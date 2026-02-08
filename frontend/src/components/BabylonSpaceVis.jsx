import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  GlowLayer,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PhotoDome,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
  VertexData,
  TrailMesh,
} from '@babylonjs/core';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';

/* ──────────── Keplerian Orbit Helpers ──────────── */
const DEG2RAD = Math.PI / 180;

/** Solve Kepler's equation M = E - e*sin(E) with Newton–Raphson */
function solveKepler(M, e, tol = 1e-8, maxIter = 30) {
  let E = M; // initial guess
  for (let i = 0; i < maxIter; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < tol) break;
  }
  return E;
}

/** Convert orbital elements → 3D position (heliocentric ecliptic) */
function orbitalPosition(orbData, timeDays) {
  const a = orbData.semiMajorAxis;       // AU
  const e = orbData.eccentricity;
  const i = orbData.inclination * DEG2RAD;
  const Omega = orbData.ascendingNodeLongitude * DEG2RAD; // longitude of ascending node
  const omega = orbData.perihelionArgument * DEG2RAD;     // argument of perihelion
  const M0 = orbData.meanAnomaly * DEG2RAD;
  const n = orbData.meanMotion * DEG2RAD;                 // degrees/day → already multiplied

  // Mean anomaly at time t
  const M = M0 + n * timeDays;
  const E = solveKepler(M, e);

  // True anomaly
  const nu = 2 * Math.atan2(
    Math.sqrt(1 + e) * Math.sin(E / 2),
    Math.sqrt(1 - e) * Math.cos(E / 2)
  );
  // Heliocentric distance
  const r = a * (1 - e * Math.cos(E));

  // Position in orbital plane
  const xOrb = r * Math.cos(nu);
  const yOrb = r * Math.sin(nu);

  // Rotate to 3D ecliptic coordinates
  const cosO = Math.cos(Omega), sinO = Math.sin(Omega);
  const cosI = Math.cos(i), sinI = Math.sin(i);
  const cosW = Math.cos(omega), sinW = Math.sin(omega);

  const x = (cosO * cosW - sinO * sinW * cosI) * xOrb + (-cosO * sinW - sinO * cosW * cosI) * yOrb;
  const y = (sinO * cosW + cosO * sinW * cosI) * xOrb + (-sinO * sinW + cosO * cosW * cosI) * yOrb;
  const z = (sinW * sinI) * xOrb + (cosW * sinI) * yOrb;

  return { x, y, z };
}

/** Earth's approximate orbital elements (J2000) */
const EARTH_ORBIT = {
  semiMajorAxis: 1.00000261,
  eccentricity: 0.01671123,
  inclination: 0.00005,
  ascendingNodeLongitude: -11.26064,
  perihelionArgument: 102.93768,
  meanAnomaly: 100.46435,
  meanMotion: 0.9856076686, // deg/day
};

/* ──────────── Scale: 1 AU = AU_SCALE babylon units ──────────── */
const AU_SCALE = 18;

export default function BabylonSpaceVis({ neos = [], onSelectNeo, selectedNeo }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const sceneRef = useRef(null);
  const asteroidsRef = useRef([]);
  const earthRef = useRef(null);
  const sunRef = useRef(null);
  const sunLightRef = useRef(null);
  const selectionRingRef = useRef(null);
  const earthOrbitLineRef = useRef(null);
  const timeRef = useRef(0);          // simulation time in days
  const clockRef = useRef(0);         // wall clock seconds (for shader uniforms)
  const trailMeshesRef = useRef([]);  // trail mesh refs for cleanup
  const [error, setError] = useState(null);
  const neoSignature = useMemo(
    () => (neos || []).map((n) => n.neoId || n.id || n.name || '').join('|'),
    [neos]
  );

  // ────────────── Initialize Babylon scene once ──────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    try {
      const engine = new Engine(canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      engine.setHardwareScalingLevel(1 / window.devicePixelRatio); // HD: render at native resolution
      engineRef.current = engine;

      const scene = new Scene(engine);
      scene.clearColor = new Color4(0, 0, 0, 1);
      sceneRef.current = scene;

      // ── Galaxy Skybox ──
      const skybox = new PhotoDome(
        'spaceSkybox',
        'https://cdn.eso.org/images/publicationjpg/eso0932a.jpg',
        { resolution: 64, size: 1000, useDirectMapping: false },
        scene
      );
      skybox.imageMode = PhotoDome.MODE_MONOSCOPIC;
      skybox.mesh.rotation.y = Math.PI / 1.5;

      // ── Camera ──
      const camera = new ArcRotateCamera(
        'camera', -Math.PI / 1.8, Math.PI / 2.3, 42, Vector3.Zero(), scene
      );
      camera.lowerRadiusLimit = 10;
      camera.upperRadiusLimit = 150;
      camera.wheelDeltaPercentage = 0.01;
      camera.panningSensibility = 1200;
      camera.attachControl(canvas, true);

      // ── Lights ──
      const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
      hemi.intensity = 0.25;

      // Sun is at the heliocentric origin
      const sunPos = Vector3.Zero();
      const sunLight = new PointLight('sunLight', sunPos.clone(), scene);
      sunLight.intensity = 1.8;
      sunLight.diffuse = new Color3(1, 0.97, 0.92);
      sunLight.range = 500;
      sunLightRef.current = sunLight;

      const fill = new PointLight('fill', new Vector3(-40, -25, -30), scene);
      fill.intensity = 0.1;
      fill.diffuse = new Color3(0.25, 0.35, 0.6);

      // ── Glow layer (shared) ── moderate kernel for tight, warm bloom
      const glow = new GlowLayer('glow', scene, { blurKernelSize: 48 });
      glow.intensity = 0.75;

      // ═══════════════════  SUN  ═══════════════════
      // Simple bright emissive sphere of light
      const sunMesh = MeshBuilder.CreateSphere('sun', { diameter: 5, segments: 64 }, scene);
      sunMesh.position = sunPos.clone();
      const sunMat = new StandardMaterial('sunMat', scene);
      sunMat.emissiveColor = new Color3(1, 0.85, 0.4);
      sunMat.diffuseColor = new Color3(0, 0, 0);
      sunMat.specularColor = new Color3(0, 0, 0);
      sunMat.disableLighting = true;
      sunMesh.material = sunMat;
      sunMesh.isPickable = false;
      glow.addIncludedOnlyMesh(sunMesh);

      glow.customEmissiveColorSelector = (mesh, subMesh, material, result) => {
        if (mesh === sunMesh) {
          result.set(1, 0.8, 0.3, 1);
        } else {
          result.set(0, 0, 0, 0);
        }
      };

      sunRef.current = sunMesh;

      // ═══════════════════  EARTH  ═══════════════════
      const earth = MeshBuilder.CreateSphere('earth', { diameter: 4, segments: 64 }, scene);
      const earthMat = new StandardMaterial('earthMat', scene);
      earthMat.diffuseTexture = new Texture(
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_atmos_2048.jpg',
        scene
      );
      earthMat.diffuseTexture.vScale = -1;
      earthMat.specularColor = new Color3(0.15, 0.15, 0.2);
      earthMat.specularPower = 12;
      earth.material = earthMat;
      earth.isPickable = true;
      earth.rotation.y = Math.PI * 0.8;
      // Place Earth at its real Keplerian position relative to Sun (t=0)
      const earthPos0 = orbitalPosition(EARTH_ORBIT, 0);
      earth.position.set(
        earthPos0.x * AU_SCALE,
        earthPos0.z * AU_SCALE,
        earthPos0.y * AU_SCALE
      );
      earthRef.current = earth;

      // Point camera at Earth's initial position
      camera.setTarget(earth.position.clone());

      // Earth atmosphere glow ring
      const earthGlow = MeshBuilder.CreateSphere('earthGlow', { diameter: 4.3, segments: 32 }, scene);
      const earthGlowMat = new StandardMaterial('earthGlowMat', scene);
      earthGlowMat.emissiveColor = new Color3(0.15, 0.4, 0.9);
      earthGlowMat.diffuseColor = new Color3(0, 0, 0);
      earthGlowMat.specularColor = new Color3(0, 0, 0);
      earthGlowMat.alpha = 0.12;
      earthGlowMat.disableLighting = true;
      earthGlow.material = earthGlowMat;
      earthGlow.isPickable = false;
      earthGlow.parent = earth;

      // ═══════  EARTH ORBIT DOTTED LINE  ═══════
      // Pre-compute ~180 points around Earth's full orbit to draw a dashed ring
      const orbitPoints = [];
      const orbitSteps = 360;
      const earthPeriodDays = 365.25;
      for (let s = 0; s <= orbitSteps; s++) {
        const tDay = (s / orbitSteps) * earthPeriodDays;
        const ep = orbitalPosition(EARTH_ORBIT, tDay);
        orbitPoints.push(new Vector3(
          ep.x * AU_SCALE,
          ep.z * AU_SCALE,
          ep.y * AU_SCALE
        ));
      }
      // Create dashed line from points
      const earthOrbitLine = MeshBuilder.CreateDashedLines('earthOrbit', {
        points: orbitPoints,
        dashSize: 0.8,
        gapSize: 0.6,
        dashNb: 400,
      }, scene);
      const orbitLineMat = new StandardMaterial('orbitLineMat', scene);
      orbitLineMat.emissiveColor = new Color3(0.15, 0.55, 1.0);
      orbitLineMat.diffuseColor = new Color3(0, 0, 0);
      orbitLineMat.specularColor = new Color3(0, 0, 0);
      orbitLineMat.disableLighting = true;
      orbitLineMat.alpha = 0.35;
      earthOrbitLine.material = orbitLineMat;
      earthOrbitLine.isPickable = false;
      earthOrbitLineRef.current = earthOrbitLine;

      // ── Selection ring ──
      const selRing = MeshBuilder.CreateTorus('selectionRing', {
        diameter: 2, thickness: 0.06, tessellation: 64,
      }, scene);
      const selRingMat = new StandardMaterial('selRingMat', scene);
      selRingMat.emissiveColor = new Color3(0, 0.85, 1);
      selRingMat.diffuseColor = new Color3(0, 0.85, 1);
      selRingMat.specularColor = new Color3(0, 0, 0);
      selRingMat.alpha = 0.9;
      selRing.material = selRingMat;
      selRing.isPickable = false;
      selRing.setEnabled(false);
      glow.addIncludedOnlyMesh(selRing);
      selectionRingRef.current = selRing;

      // ── Pointer pick ──
      scene.onPointerObservable.add((pointerInfo) => {
        if (pointerInfo.type === PointerEventTypes.POINTERPICK) {
          const mesh = pointerInfo.pickInfo?.pickedMesh;
          if (mesh?.name === 'earth') {
            if (onSelectNeo) {
              onSelectNeo({
                name: 'Planet Earth', neoId: 'EARTH', riskLevel: 'SAFE',
                estimatedDiameter: { max: 12742000 }, absoluteMagnitudeH: '-27',
                isPotentiallyHazardous: false, isEarth: true,
              });
            }
            return;
          }
          if (mesh?.metadata?.neo && onSelectNeo) {
            onSelectNeo(mesh.metadata.neo);
          }
        }
      });

      // ════════════════  RENDER LOOP  ════════════════
      scene.onBeforeRenderObservable.add(() => {
        const dtSec = scene.getEngine().getDeltaTime() * 0.001;
        clockRef.current += dtSec;

        // Time warp: 1 real second = 2 orbital days (tuneable)
        const TIME_WARP = 2;
        timeRef.current += dtSec * TIME_WARP;
        const tDays = timeRef.current;

        // ── Move Earth along its real Keplerian orbit ──
        if (earthRef.current) {
          const ep = orbitalPosition(EARTH_ORBIT, tDays);
          earthRef.current.position.set(
            ep.x * AU_SCALE,
            ep.z * AU_SCALE,
            ep.y * AU_SCALE
          );
          // Spin on axis
          earthRef.current.rotation.y += dtSec * 0.15;

          // Camera smoothly follows Earth
          const cam = scene.activeCamera;
          if (cam) {
            cam.setTarget(earthRef.current.position);
          }
        }

        // Sun is a simple emissive sphere — no shader uniforms to update

        // ── Move asteroids along Keplerian orbits (heliocentric) ──
        asteroidsRef.current.forEach((ast) => {
          // All asteroids use heliocentric Keplerian positions
          const pos = orbitalPosition(ast.orbData, tDays);
          ast.mesh.position.set(
            pos.x * AU_SCALE,
            pos.z * AU_SCALE,
            pos.y * AU_SCALE
          );
          // Tumble
          ast.mesh.rotation.x += dtSec * 0.6;
          ast.mesh.rotation.y += dtSec * 0.9;
        });

        // ── Selection ring tracking ──
        if (selectionRingRef.current) {
          const ring = selectionRingRef.current;
          const selNeo = ring._trackedNeo;
          if (selNeo) {
            const found = asteroidsRef.current.find((a) => {
              const neo = a.neo;
              return (neo?.neoId || neo?.id || neo?.name) === (selNeo?.neoId || selNeo?.id || selNeo?.name);
            });
            if (found) {
              const pos = found.mesh.position;
              const ext = found.mesh.getBoundingInfo().boundingBox.extendSizeWorld;
              ring.position.set(pos.x, pos.y - ext.y - 0.15, pos.z);
              const maxR = Math.max(ext.x, ext.z) * 3.0;
              ring.scaling.set(maxR / 2, 1, maxR / 2);
              ring.setEnabled(true);
            } else {
              ring.setEnabled(false);
            }
          }
        }
      });

      engine.runRenderLoop(() => {
        if (scene.activeCamera) scene.render();
      });

      const handleResize = () => engine.resize();
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        scene.dispose();
        engine.dispose();
      };
    } catch (err) {
      console.error('Babylon visualization error', err);
      setError(err.message);
    }

    return undefined;
  }, [onSelectNeo]);

  // ────────── Sync selection ring ──────────
  useEffect(() => {
    const ring = selectionRingRef.current;
    if (!ring) return;
    if (selectedNeo && !selectedNeo.isEarth) {
      ring._trackedNeo = selectedNeo;
      ring.setEnabled(true);
    } else {
      ring._trackedNeo = null;
      ring.setEnabled(false);
    }
  }, [selectedNeo]);

  // ════════════════  REBUILD ASTEROIDS  ════════════════
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;

    // Cleanup previous
    asteroidsRef.current.forEach(({ mesh }) => mesh.dispose());
    asteroidsRef.current = [];
    trailMeshesRef.current.forEach((t) => t.dispose());
    trailMeshesRef.current = [];

    // Deterministic pseudo-random
    function seededRandom(s) {
      let x = Math.sin(s * 9301 + 49297) * 49297;
      return x - Math.floor(x);
    }

    // HD stone texture
    const stoneTextureUrl =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/FullMoon2010.jpg/2048px-FullMoon2010.jpg';

    neos.slice(0, 60).forEach((neo, index) => {
      const seed = index * 137.5 + 73.1;
      const r = (off) => seededRandom(seed + off);

      // ── Realistic small size — asteroids are tiny compared to Earth ──
      // Real NEO diameters range ~10 m – 10 km; Earth is ~12 742 km.
      // We keep them just large enough to see & click (0.15 – 0.6 scene units)
      // while Earth is 4 units diameter → ratio ≈ 1:10 to 1:27 (visually compressed but feels real).
      const rawSize = Math.max(0.15, Math.min(0.6, (neo?.estimatedDiameter?.max || 100) / 1500));
      const size = rawSize;

      // ── Stone colour with risk tint ──
      const baseVal = 0.45 + r(1) * 0.35;
      const warmth = r(2) * 0.12;
      const stoneColor = new Color3(
        baseVal + warmth + r(3) * 0.08,
        baseVal + r(4) * 0.06,
        baseVal - warmth + r(5) * 0.04
      );
      let tintMul;
      if (neo?.riskLevel === 'CRITICAL') tintMul = new Color3(1.2, 0.85, 0.8);
      else if (neo?.riskLevel === 'HIGH') tintMul = new Color3(1.1, 0.95, 0.85);
      else if (neo?.isPotentiallyHazardous) tintMul = new Color3(1.05, 1.0, 0.9);
      else tintMul = new Color3(1, 1, 1);

      const material = new StandardMaterial(`asteroidMat-${index}`, scene);
      material.diffuseTexture = new Texture(stoneTextureUrl, scene);
      material.diffuseTexture.uOffset = r(10) * 2;
      material.diffuseTexture.vOffset = r(11) * 2;
      material.diffuseTexture.uScale = 1.5 + r(12) * 2;
      material.diffuseTexture.vScale = 1.5 + r(13) * 2;
      material.diffuseColor = new Color3(
        stoneColor.r * tintMul.r, stoneColor.g * tintMul.g, stoneColor.b * tintMul.b
      );
      material.specularColor = new Color3(0.06, 0.06, 0.06);
      material.specularPower = 4;
      material.ambientColor = new Color3(0.1, 0.1, 0.1);
      material.emissiveColor = new Color3(0.015, 0.015, 0.015);
      material.bumpTexture = new Texture(stoneTextureUrl, scene);
      material.bumpTexture.level = 2.0;
      material.bumpTexture.uOffset = material.diffuseTexture.uOffset;
      material.bumpTexture.vOffset = material.diffuseTexture.vOffset;
      material.bumpTexture.uScale = material.diffuseTexture.uScale;
      material.bumpTexture.vScale = material.diffuseTexture.vScale;

      // ── Irregular asteroid shape (compact) ──
      const dX = size * (1.0 + r(20) * 1.0);
      const dY = size * (0.6 + r(21) * 0.8);
      const dZ = size * (0.7 + r(22) * 1.0);
      const segs = 12;

      const mesh = MeshBuilder.CreateSphere(`asteroid-${index}`, {
        diameterX: dX, diameterY: dY, diameterZ: dZ, segments: segs,
      }, scene);

      // Vertex displacement (craters, ridges, noise)
      const positions = mesh.getVerticesData('position');
      if (positions) {
        const f1 = 2.5 + r(30) * 3, f2 = 6 + r(31) * 5, f3 = 12 + r(32) * 8;
        const f4 = 20 + r(33) * 15, f5 = 35 + r(34) * 20, f6 = 55 + r(35) * 30;
        const p1 = r(40) * 100, p2 = r(41) * 100, p3 = r(42) * 100;
        const p4 = r(43) * 100, p5 = r(44) * 100, p6 = r(45) * 100;
        const a1 = 0.3 + r(50) * 0.3, a2 = 0.15 + r(51) * 0.2, a3 = 0.08 + r(52) * 0.15;
        const a4 = 0.05 + r(53) * 0.1, a5 = 0.03 + r(54) * 0.06, a6 = 0.01 + r(55) * 0.04;

        const numCraters = Math.floor(r(60) * 5);
        const craters = [];
        for (let c = 0; c < numCraters; c++) {
          const theta = r(70 + c * 3) * Math.PI * 2;
          const phi = r(71 + c * 3) * Math.PI;
          craters.push({
            cx: Math.sin(phi) * Math.cos(theta), cy: Math.cos(phi),
            cz: Math.sin(phi) * Math.sin(theta),
            radius: 0.25 + r(72 + c * 3) * 0.5, depth: 0.15 + r(73 + c * 3) * 0.25,
          });
        }

        for (let idx = 0; idx < positions.length; idx += 3) {
          const x = positions[idx], y = positions[idx + 1], z = positions[idx + 2];
          const len = Math.sqrt(x * x + y * y + z * z) || 1;
          const nx = x / len, ny = y / len, nz = z / len;
          const n1 = Math.sin(nx * f1 + p1) * Math.cos(ny * f1 * 0.9 + p1) * Math.sin(nz * f1 * 1.1 + p1);
          const n2 = Math.sin(nx * f2 + p2) * Math.cos(ny * f2 + p2) * Math.sin(nz * f2 * 0.8 + p2);
          const n3 = Math.cos(nx * f3 + ny * f3 * 0.7 + nz * f3 + p3);
          const n4 = Math.sin(nx * f4 + p4) * Math.sin(nz * f4 + p4);
          const n5 = Math.cos(nx * f5 + ny * f5 + p5) * Math.sin(nz * f5 + p5);
          const n6 = Math.sin(nx * f6 + ny * f6 + nz * f6 + p6);
          let disp = 1.0 + n1 * a1 + n2 * a2 + n3 * a3 + n4 * a4 + n5 * a5 + n6 * a6;
          for (const cr of craters) {
            const dot = nx * cr.cx + ny * cr.cy + nz * cr.cz;
            const angDist = Math.acos(Math.min(1, Math.max(-1, dot)));
            if (angDist < cr.radius) {
              const t = angDist / cr.radius;
              disp -= cr.depth * (1 - t * t);
            }
          }
          const ridgeFreq = 8 + r(80) * 6, ridgePhase = r(81) * 100;
          const ridgeVal = Math.sin(nx * ridgeFreq + ny * ridgeFreq * 0.6 + ridgePhase);
          if (ridgeVal > 0.8) disp += (ridgeVal - 0.8) * 0.6;
          positions[idx] = x * disp;
          positions[idx + 1] = y * disp;
          positions[idx + 2] = z * disp;
        }
        mesh.updateVerticesData('position', positions);
        const normals = mesh.getVerticesData('normal');
        const indices = mesh.getIndices();
        if (normals && indices) {
          VertexData.ComputeNormals(positions, indices, normals);
          mesh.updateVerticesData('normal', normals);
        }
      }

      mesh.material = material;
      mesh.metadata = { neo };
      mesh.isPickable = true;
      mesh.rotation.x = Math.random() * Math.PI * 2;
      mesh.rotation.y = Math.random() * Math.PI * 2;
      mesh.rotation.z = Math.random() * Math.PI * 2;

      // ── Orbital data or fallback ──
      const od = neo?.orbitalData;
      const hasOrbitalData = od && od.semiMajorAxis && od.eccentricity != null && od.meanMotion;

      let orbData = null;
      let fallbackRadius, fallbackAngle, fallbackSpeed, fallbackY, fallbackEcc;

      if (hasOrbitalData) {
        orbData = od;
        // Set initial heliocentric position from real Keplerian elements
        const pos0 = orbitalPosition(orbData, 0);
        mesh.position.set(
          pos0.x * AU_SCALE,
          pos0.z * AU_SCALE,
          pos0.y * AU_SCALE
        );
      } else {
        // Fallback: synthesise pseudo-Keplerian orbit from miss-distance data
        const missAU = neo?.closeApproachDates?.[0]?.missDistance?.astronomical || (0.05 + r(90) * 0.3);
        const synA = 1.0 + missAU * 0.5 + r(95) * 0.5;         // AU
        const synE = 0.2 + r(94) * 0.4;
        const synI = r(96) * 15;
        const synOmega = r(97) * 360;
        const synW = r(98) * 360;
        const synM0 = r(99) * 360;
        const synN = 0.9856 / Math.pow(synA, 1.5);              // Kepler's 3rd law
        orbData = {
          semiMajorAxis: synA, eccentricity: synE, inclination: synI,
          ascendingNodeLongitude: synOmega, perihelionArgument: synW,
          meanAnomaly: synM0, meanMotion: synN,
        };
        // Set initial heliocentric position
        const pos0 = orbitalPosition(orbData, 0);
        mesh.position.set(
          pos0.x * AU_SCALE,
          pos0.z * AU_SCALE,
          pos0.y * AU_SCALE
        );
      }
      // Mark every asteroid as orbital (real or synthesised)
      const effectiveHasOrbital = true;

      // ── Trail (3-4 seconds visible behind asteroid) ──
      try {
        const trailWidth = Math.max(0.15, size * 1.0);   // visible trail width
        const trailLength = 500; // ~8 seconds at 60fps — long visible tail
        const trail = new TrailMesh('trail-' + index, mesh, scene, trailWidth, trailLength, false);
        const trailMat = new StandardMaterial('trailMat-' + index, scene);
        // Colour trail by risk level
        if (neo?.riskLevel === 'CRITICAL') {
          trailMat.emissiveColor = new Color3(1.0, 0.2, 0.15);
        } else if (neo?.riskLevel === 'HIGH') {
          trailMat.emissiveColor = new Color3(1.0, 0.55, 0.1);
        } else if (neo?.isPotentiallyHazardous) {
          trailMat.emissiveColor = new Color3(0.9, 0.75, 0.2);
        } else {
          trailMat.emissiveColor = new Color3(0.3, 0.55, 0.9);
        }
        trailMat.diffuseColor = new Color3(0, 0, 0);
        trailMat.specularColor = new Color3(0, 0, 0);
        trailMat.alpha = 0.55;
        trailMat.disableLighting = true;
        trailMat.backFaceCulling = false;
        trail.material = trailMat;
        trail.isPickable = false;
        trailMeshesRef.current.push(trail);
        // Start trail after a short delay so the initial position is settled
        setTimeout(() => { try { trail.start(); } catch(_){} }, 100);
      } catch (e) {
        // TrailMesh may not be available in all Babylon versions — silently skip
        console.warn('TrailMesh not available, skipping trail for asteroid', index);
      }

      asteroidsRef.current.push({
        mesh, neo,
        hasOrbitalData: effectiveHasOrbital,
        orbData,
        radius: 20,
        angle: 0,
        speed: 0.002,
        y: 0,
        ecc: 0,
      });
    });
  }, [neoSignature]);

  if (error) {
    return (
      <div style={{
        width: '100%', height: '100%', display: 'flex', alignItems: 'center',
        justifyContent: 'center', color: '#ff7777',
      }}>
        Babylon error: {error}
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
}
