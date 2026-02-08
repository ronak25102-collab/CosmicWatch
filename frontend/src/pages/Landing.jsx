import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../hooks/useAuth'
import UserDropdown from '../components/UserDropdown'
import { HomeIcon } from '../components/HomeIcon'
import '../styles/Landing.css'
import '../styles/LogoAnimations.css'

const FONT_LINKS = [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800;900&display=swap' },
  { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;600;700;900&family=Rajdhani:wght@300;400;500;600;700&display=swap' },
]

const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'

export default function Landing() {
  const navigate = useNavigate()
  const { token } = useAuthStore()
  const starsRef = useRef(null)
  const navRef = useRef(null)
  const heroRef = useRef(null)
  const earthRef = useRef(null)

  const scrollToSection = (id) => {
    const target = document.getElementById(id)
    if (target) target.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    const head = document.head
    const addedLinks = FONT_LINKS.map((linkConfig) => {
      if (document.querySelector(`link[href="${linkConfig.href}"]`)) return null
      const linkEl = document.createElement('link')
      linkEl.rel = linkConfig.rel
      linkEl.href = linkConfig.href
      if (linkConfig.crossOrigin) linkEl.crossOrigin = linkConfig.crossOrigin
      head.appendChild(linkEl)
      return linkEl
    })

    let threeScript
    let isCancelled = false
    const cleanupFns = []

    const addBackgroundStars = () => {
      const container = starsRef.current
      if (!container) return
      const created = []
      const extraStars = 600
      for (let i = 0; i < extraStars; i += 1) {
        const star = document.createElement('span')
        star.style.left = `${Math.random() * 100}%`
        star.style.top = `${Math.random() * 100}%`
        star.style.animationDelay = `${(Math.random() * 3).toFixed(2)}s`
        star.style.opacity = `${(0.4 + Math.random() * 0.6).toFixed(2)}`
        container.appendChild(star)
        created.push(star)
      }
      cleanupFns.push(() => {
        created.forEach((star) => {
          if (star.parentNode) star.parentNode.removeChild(star)
        })
      })
    }

    const setupNavObserver = () => {
      const nav = navRef.current
      const hero = heroRef.current
      if (!nav || !hero) return
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.intersectionRatio < 1) nav.classList.add('scrolled')
            else nav.classList.remove('scrolled')
          })
        },
        { threshold: 0.5 },
      )
      observer.observe(hero)
      cleanupFns.push(() => observer.disconnect())
    }

    const setupAnimateObserver = () => {
      const animateObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible')
              animateObserver.unobserve(entry.target)
            }
          })
        },
        { rootMargin: '0px 0px -80px 0px', threshold: 0 },
      )

      const animated = Array.from(document.querySelectorAll('[data-animate]'))
      animated.forEach((el, index) => {
        if (el.classList.contains('stat')) el.dataset.delay = `${index * 120}`
        if (el.classList.contains('feature-card')) el.style.transitionDelay = `${index * 0.08}s`
        animateObserver.observe(el)
      })

      cleanupFns.push(() => {
        animated.forEach((el) => animateObserver.unobserve(el))
        animateObserver.disconnect()
      })
    }

    const setupAnchors = () => {
      const anchors = Array.from(document.querySelectorAll('a[href^="#"]'))
      const handleAnchor = (event) => {
        const id = event.currentTarget.getAttribute('href')
        if (!id || id === '#') return
        const target = document.querySelector(id)
        if (target) {
          event.preventDefault()
          target.scrollIntoView({ behavior: 'smooth' })
        }
      }
      anchors.forEach((a) => a.addEventListener('click', handleAnchor))
      return () => anchors.forEach((a) => a.removeEventListener('click', handleAnchor))
    }

    const initGlobe = (THREE) => {
      const container = earthRef.current
      if (!container || !THREE) return

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200)
      camera.position.z = 2.5

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
      renderer.setClearColor(0x000000, 0)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.1
      renderer.outputColorSpace = THREE.SRGBColorSpace
      container.innerHTML = ''
      container.appendChild(renderer.domElement)

      const updateSize = () => {
        const w = container.clientWidth || 600
        const h = container.clientHeight || 600
        renderer.setSize(w, h)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      updateSize()

      const texLoader = new THREE.TextureLoader()
      const urls = {
        map: 'https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg',
        specular: 'https://threejs.org/examples/textures/planets/earth_specular_2048.jpg',
        normal: 'https://threejs.org/examples/textures/planets/earth_normal_2048.jpg',
        emissive: 'https://threejs.org/examples/textures/planets/earth_lights_2048.png',
        clouds: 'https://threejs.org/examples/textures/planets/earth_clouds_1024.png',
      }

      // Sun direction (normalized) — used by custom shaders
      const sunDir = new THREE.Vector3(5, 2, 5).normalize()

      // Earth group with axial tilt
      const group = new THREE.Group()
      group.rotation.z = -23.4 * Math.PI / 180
      scene.add(group)

      // ── Stars: 12,000 distributed on a spherical shell ──
      const starGeo = new THREE.BufferGeometry()
      const starCount = 12000
      const starPos = new Float32Array(starCount * 3)
      for (let i = 0; i < starCount; i++) {
        const theta = Math.acos(2 * Math.random() - 1)
        const phi = 2 * Math.PI * Math.random()
        const r = 40 + Math.random() * 40
        starPos[i * 3]     = r * Math.sin(theta) * Math.cos(phi)
        starPos[i * 3 + 1] = r * Math.sin(theta) * Math.sin(phi)
        starPos[i * 3 + 2] = r * Math.cos(theta)
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
      const starMat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.018,
        transparent: true,
        opacity: 0.4,
        sizeAttenuation: true,
      })
      const starsMesh = new THREE.Points(starGeo, starMat)
      scene.add(starsMesh)

      // ── Earth — custom day/night shader ──
      const earthGeometry = new THREE.SphereGeometry(1, 128, 128)
      const earthMap = texLoader.load(urls.map)
      earthMap.colorSpace = THREE.SRGBColorSpace
      const earthNormal = texLoader.load(urls.normal)
      const earthSpecMap = texLoader.load(urls.specular)
      const earthNightMap = texLoader.load(urls.emissive)

      const earthVertShader = `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vPosW;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vPosW = worldPos.xyz;
          vNormalW = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `

      const earthFragShader = `
        uniform sampler2D uDayMap;
        uniform sampler2D uNightMap;
        uniform sampler2D uSpecMap;
        uniform sampler2D uNormalMap;
        uniform vec3 uSunDir;
        uniform vec3 uCameraPos;

        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vPosW;

        void main() {
          vec3 N = normalize(vNormalW);
          float NdotL = dot(N, uSunDir);

          // Day color with diffuse shading
          vec3 dayColor = texture2D(uDayMap, vUv).rgb;
          float diffuse = max(NdotL, 0.0);
          vec3 lit = dayColor * (0.06 + diffuse * 1.1);

          // Night city lights — warm amber
          vec3 nightTex = texture2D(uNightMap, vUv).rgb;
          vec3 nightColor = nightTex * vec3(1.0, 0.75, 0.4) * 1.4;

          // Smooth terminator blend
          float terminator = smoothstep(-0.15, 0.2, NdotL);
          vec3 color = mix(nightColor, lit, terminator);

          // Terminator glow — warm sunrise line
          float tGlow = exp(-pow((NdotL + 0.02) * 8.0, 2.0)) * 0.35;
          color += vec3(1.0, 0.5, 0.15) * tGlow;

          // Ocean specular reflection
          float spec = texture2D(uSpecMap, vUv).r;
          vec3 V = normalize(uCameraPos - vPosW);
          vec3 H = normalize(uSunDir + V);
          float specular = pow(max(dot(N, H), 0.0), 60.0) * spec * diffuse;
          color += vec3(1.0, 0.95, 0.85) * specular * 0.9;

          gl_FragColor = vec4(color, 1.0);
        }
      `

      const earthMaterial = new THREE.ShaderMaterial({
        vertexShader: earthVertShader,
        fragmentShader: earthFragShader,
        uniforms: {
          uDayMap: { value: earthMap },
          uNightMap: { value: earthNightMap },
          uSpecMap: { value: earthSpecMap },
          uNormalMap: { value: earthNormal },
          uSunDir: { value: sunDir },
          uCameraPos: { value: camera.position },
        },
      })
      const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial)
      group.add(earthMesh)

      // ── Cloud layer ──
      const cloudGeo = new THREE.SphereGeometry(1.008, 128, 128)
      const cloudTex = texLoader.load(urls.clouds)
      const cloudMat = new THREE.MeshPhongMaterial({
        map: cloudTex,
        alphaMap: cloudTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const clouds = new THREE.Mesh(cloudGeo, cloudMat)
      group.add(clouds)

      // ── Triple-layer atmosphere ──

      // Layer 1: Inner Fresnel rim (front faces)
      const atmosVertInner = `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `
      const atmosFragInner = `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vec3 viewDir = normalize(-vPosition);
          float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
          float intensity = pow(rim, 4.0) * 0.85;
          vec3 deep = vec3(0.08, 0.25, 0.9);
          vec3 light = vec3(0.4, 0.7, 1.0);
          vec3 col = mix(deep, light, pow(rim, 2.0));
          gl_FragColor = vec4(col, intensity);
        }
      `
      const atmosGeoInner = new THREE.SphereGeometry(1.012, 128, 128)
      const atmosMatInner = new THREE.ShaderMaterial({
        vertexShader: atmosVertInner,
        fragmentShader: atmosFragInner,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
      })
      const atmosInner = new THREE.Mesh(atmosGeoInner, atmosMatInner)
      group.add(atmosInner)

      // Layer 2: Outer glow (back faces)
      const atmosVertOuter = `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `
      const atmosFragOuter = `
        varying vec3 vNormal;
        void main() {
          float rim = dot(vNormal, vec3(0.0, 0.0, 1.0));
          float intensity = pow(0.72 - rim, 5.0) * 0.7;
          vec3 col = vec3(0.3, 0.6, 1.0);
          gl_FragColor = vec4(col, 1.0) * intensity;
        }
      `
      const atmosGeoOuter = new THREE.SphereGeometry(1.14, 128, 128)
      const atmosMatOuter = new THREE.ShaderMaterial({
        vertexShader: atmosVertOuter,
        fragmentShader: atmosFragOuter,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
      const atmosOuter = new THREE.Mesh(atmosGeoOuter, atmosMatOuter)
      group.add(atmosOuter)

      // Layer 3: Wide halo — very subtle big glow
      const haloFragOuter = `
        varying vec3 vNormal;
        void main() {
          float rim = dot(vNormal, vec3(0.0, 0.0, 1.0));
          float intensity = pow(0.55 - rim, 3.0) * 0.25;
          vec3 col = vec3(0.2, 0.45, 0.95);
          gl_FragColor = vec4(col, 1.0) * max(intensity, 0.0);
        }
      `
      const haloGeo = new THREE.SphereGeometry(1.35, 64, 64)
      const haloMat = new THREE.ShaderMaterial({
        vertexShader: atmosVertOuter,
        fragmentShader: haloFragOuter,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
      const haloMesh = new THREE.Mesh(haloGeo, haloMat)
      group.add(haloMesh)

      // ── Lighting (for clouds layer) ──
      const sunLight = new THREE.DirectionalLight(0xfff8e8, 2.8)
      sunLight.position.set(5, 2, 5)
      scene.add(sunLight)

      const fillLight = new THREE.DirectionalLight(0x3355aa, 0.08)
      fillLight.position.set(-4, -1, -3)
      scene.add(fillLight)

      scene.add(new THREE.AmbientLight(0x080818, 0.12))

      // ── Mouse parallax ──
      let mouseX = 0
      let mouseY = 0
      const onMouseMove = (e) => {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 0.3
        mouseY = (e.clientY / window.innerHeight - 0.5) * 0.3
      }
      window.addEventListener('mousemove', onMouseMove)

      let animationId
      const animate = () => {
        animationId = requestAnimationFrame(animate)

        earthMesh.rotation.y += 0.0008
        clouds.rotation.y += 0.0011

        starsMesh.rotation.y -= 0.00006
        starsMesh.rotation.x += 0.00002

        // Smooth camera parallax
        camera.position.x += (mouseX - camera.position.x) * 0.02
        camera.position.y += (-mouseY - camera.position.y) * 0.02
        camera.lookAt(0, 0, 0)

        // Update camera pos uniform for specular
        earthMaterial.uniforms.uCameraPos.value.copy(camera.position)

        renderer.render(scene, camera)
      }
      animate()

      window.addEventListener('resize', updateSize)

      cleanupFns.push(() => {
        cancelAnimationFrame(animationId)
        window.removeEventListener('resize', updateSize)
        window.removeEventListener('mousemove', onMouseMove)
        renderer.dispose()
        starGeo.dispose()
        starMat.dispose()
        earthGeometry.dispose()
        earthMaterial.dispose()
        cloudGeo.dispose()
        cloudMat.dispose()
        atmosGeoInner.dispose()
        atmosMatInner.dispose()
        atmosGeoOuter.dispose()
        atmosMatOuter.dispose()
        haloGeo.dispose()
        haloMat.dispose()
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement)
        }
      })
    }

    addBackgroundStars()
    setupNavObserver()
    setupAnimateObserver()
    const removeAnchors = setupAnchors()

    const ensureThree = () =>
      new Promise((resolve) => {
        if (window.THREE) {
          resolve(window.THREE)
          return
        }
        threeScript = document.createElement('script')
        threeScript.src = THREE_CDN
        threeScript.async = true
        threeScript.onload = () => resolve(window.THREE)
        threeScript.onerror = () => resolve(null)
        head.appendChild(threeScript)
      })

    ensureThree().then((THREE) => {
      if (!isCancelled && THREE) initGlobe(THREE)
    })

    return () => {
      isCancelled = true
      cleanupFns.forEach((fn) => fn())
      if (removeAnchors) removeAnchors()
      addedLinks.filter(Boolean).forEach((link) => head.removeChild(link))
      if (threeScript && threeScript.parentNode) threeScript.parentNode.removeChild(threeScript)
    }
  }, [])

  return (
    <div className="landing-page">
      <div className="starfield">
        <div className="stars" id="bg-stars" ref={starsRef}>
          {Array.from({ length: 10 }).map((_, index) => (
            <span key={index} />
          ))}
        </div>
      </div>

      <div className="earth-wrap" aria-hidden="true">
        <div className="earth-globe" id="earth-globe-container" ref={earthRef} />
      </div>
      <nav id="nav" ref={navRef}>
        <a href="#" className="logo cosmic-logo-container">
          <div className="logo-icon-wrapper">
            <HomeIcon size={32} />
          </div>
          COSMIC WATCH
        </a>
        <ul className="nav-links">
          <li>
            <a href="/astrobook" onClick={(e) => { e.preventDefault(); navigate('/astrobook') }}>Astrobook</a>
          </li>
          <li>
            <a href="/community" onClick={(e) => { e.preventDefault(); navigate('/community') }}>Community</a>
          </li>
          <li>
            <a href="#support" onClick={(e) => { e.preventDefault(); scrollToSection('support') }}>Support</a>
          </li>
        </ul>
        {token ? (
          <UserDropdown />
        ) : (
          <button className="cta-nav" type="button" onClick={() => navigate('/login')}>
            Sign In
          </button>
        )}
      </nav>

      <header className="hero" ref={heroRef}>
        <div className="hero-orb" aria-hidden="true" />
        <p className="hero-badge">Near-Earth Object Monitoring</p>
        <h1>
          Track the Cosmos.
          <br />
          Protect the Planet.
        </h1>
        <p className="tagline">
          Real-time asteroid data from NASA, risk analysis, and alerts—in one immersive dashboard. For researchers,
          enthusiasts, and everyone who looks up.
        </p>
        <div className="hero-cta">
          <button className="btn-primary" type="button" onClick={() => navigate('/dashboard')}>
            Track Live Threats
          </button>
        </div>
      </header>

      <div className="stats" data-animate>
        <div className="stat" data-animate>
          <span className="stat-value">28k+</span>
          <span className="stat-label">NEOs Tracked</span>
        </div>
        <div className="stat" data-animate>
          <span className="stat-value">2,300+</span>
          <span className="stat-label">Hazardous Objects</span>
        </div>
        <div className="stat" data-animate>
          <span className="stat-value">24/7</span>
          <span className="stat-label">Real-time Alerts</span>
        </div>
      </div>

      <section className="features-section">
        <h2 className="section-title">Advanced <span>Capabilities</span></h2>
        <div className="features">
          <div className="feature-card" data-animate>
            <div className="icon">🛰️</div>
            <h3>Live 3D Tracking</h3>
            <p>Visualize asteroids in real-time 3D space relative to Earth, with accurate orbital trajectories.</p>
          </div>
          <div className="feature-card" data-animate>
            <div className="icon">📊</div>
            <h3>Risk Analysis</h3>
            <p>Advanced algorithms calculate impact probabilities and close-approach distances instantly.</p>
          </div>
          <div className="feature-card" data-animate>
            <div className="icon">🔔</div>
            <h3>Instant Alerts</h3>
            <p>Receive immediate notifications when hazardous objects enter near-Earth orbit or high-risk zones.</p>
          </div>
          <div className="feature-card" data-animate>
            <div className="icon">🌍</div>
            <h3>Community Intel</h3>
            <p>Join a global network of detailed observations and share findings with other sky-watchers.</p>
          </div>
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-box" data-animate>
          <h2>Ready to Explore?</h2>
          <p>Join thousands of users monitoring the skies today. Start your journey into planetary defense.</p>
          <button className="btn-primary" onClick={() => navigate('/register')}>
            Get Started Free
          </button>
        </div>
      </section>

      <footer id="support">
        <div className="footer-grid">
          <div className="footer-col footer-brand">
            <h3>COSMIC WATCH</h3>
            <p>Tracking near-Earth objects in real time. Powered by NASA open data and a passion for planetary defense.</p>
          </div>
          <div className="footer-col">
            <h4>Quick Links</h4>
            <ul>
              <li><a href="/dashboard" onClick={(e) => { e.preventDefault(); navigate('/dashboard') }}>Dashboard</a></li>
              <li><a href="/community" onClick={(e) => { e.preventDefault(); navigate('/community') }}>Community</a></li>
              <li><a href="/register" onClick={(e) => { e.preventDefault(); navigate('/register') }}>Create Account</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Resources</h4>
            <ul>
              <li><a href="https://cneos.jpl.nasa.gov/" target="_blank" rel="noopener noreferrer">NASA CNEOS</a></li>
              <li><a href="https://api.nasa.gov/" target="_blank" rel="noopener noreferrer">NASA Open API</a></li>
              <li><a href="https://www.asteroidday.org/" target="_blank" rel="noopener noreferrer">Asteroid Day</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Contact &amp; Support</h4>
            <ul>
              <li><a href="mailto:support@cosmicwatch.dev">support@cosmicwatch.dev</a></li>
              <li><a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a></li>
            </ul>
            <p className="footer-help">Have a question or found a bug? Reach out — we'd love to hear from you.</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} Cosmic Watch. All rights reserved.</p>
          <p className="footer-tagline">Built for the cosmos. Designed for humanity.</p>
        </div>
      </footer>
    </div>
  )
}
