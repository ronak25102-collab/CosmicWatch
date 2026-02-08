const axios = require('axios');
const NEO = require('../models/NEO');
const User = require('../models/User');
const Alert = require('../models/Alert');

const NASA_API_KEY = process.env.NASA_API_KEY || 'DEMO_KEY';
const NASA_NEO_API_URL = 'https://api.nasa.gov/neo/rest/v1';

/**
 * Unified risk-score algorithm with balanced distribution.
 * Accepts EITHER raw NASA shape or our DB shape — checks both field names.
 * Scoring is calibrated to produce diverse risk levels:
 *   - CRITICAL (80-100): Only truly dangerous close approaches
 *   - HIGH (55-79): Significant concern, close approach + large size
 *   - MEDIUM (30-54): Moderate tracking priority
 *   - LOW (0-29): Minimal concern, far passes or small objects
 */
const calculateRiskScore = (neo) => {
  let score = 0;

  // Hazardous designation: 25 pts (reduced from 40 to allow more variance)
  const hazardous = neo.is_potentially_hazardous_asteroid ?? neo.isPotentiallyHazardous;
  if (hazardous) score += 25;

  // Diameter: up to 25 pts (more granular)
  const diameter =
    neo.estimated_diameter?.meters?.estimated_diameter_max ??
    neo.estimatedDiameter?.max ??
    0;
  if (diameter > 1000) score += 25;      // City-killer+
  else if (diameter > 500) score += 18;  // Very large
  else if (diameter > 300) score += 12;  // Large
  else if (diameter > 140) score += 8;   // Hazardous threshold
  else if (diameter > 50) score += 4;    // Small but notable
  else if (diameter > 20) score += 2;    // Very small
  // else: <20m adds 0 pts (would burn up)

  // Pick the best close-approach record (raw or DB)
  const rawCA = neo.close_approach_data;
  const dbCA  = neo.closeApproachDates;
  let approach = null;

  if (rawCA && rawCA.length > 0) {
    approach = {
      missAU: parseFloat(rawCA[0].miss_distance?.astronomical) || 1,
      velKmS: parseFloat(rawCA[0].relative_velocity?.kilometers_per_second) || 0,
    };
  } else if (dbCA && dbCA.length > 0) {
    approach = {
      missAU: dbCA[0].missDistance?.astronomical || 1,
      velKmS: dbCA[0].relativeVelocity?.kmPerSecond || 0,
    };
  }

  if (approach) {
    // Distance: up to 35 pts (stricter thresholds - most NEOs pass far away)
    if (approach.missAU < 0.002) score += 35;       // Extremely close (<300,000 km)
    else if (approach.missAU < 0.005) score += 28;  // Very close (<750,000 km)
    else if (approach.missAU < 0.01) score += 20;   // Close (<1.5M km)
    else if (approach.missAU < 0.02) score += 14;   // Notable (<3M km)
    else if (approach.missAU < 0.05) score += 8;    // Moderate (<7.5M km)
    else if (approach.missAU < 0.1) score += 4;     // Distant (<15M km)
    else if (approach.missAU < 0.2) score += 2;     // Far (<30M km)
    // else: >0.2 AU adds 0 pts

    // Velocity: up to 15 pts (high velocity = less warning time)
    if (approach.velKmS > 35) score += 15;      // Extremely fast
    else if (approach.velKmS > 25) score += 10; // Very fast
    else if (approach.velKmS > 18) score += 6;  // Fast
    else if (approach.velKmS > 12) score += 3;  // Moderate
    // else: <12 km/s adds 0 pts (typical)
  }

  return Math.min(score, 100);
};

const getRiskLevel = (score) => {
  if (score >= 80) return 'CRITICAL';  // Only the most dangerous
  if (score >= 55) return 'HIGH';      // Significant concern
  if (score >= 30) return 'MEDIUM';    // Worth monitoring
  return 'LOW';                        // Minimal concern
};

// Helper: map raw NASA close approach data to our schema
const mapCloseApproachData = (closeApproachArray) => {
  return (closeApproachArray || []).map((ca) => ({
    date: ca.close_approach_date_full || ca.close_approach_date,
    relativeVelocity: {
      kmPerSecond: parseFloat(ca.relative_velocity?.kilometers_per_second) || 0,
      kmPerHour: parseFloat(ca.relative_velocity?.kilometers_per_hour) || 0,
      milesPerHour: parseFloat(ca.relative_velocity?.miles_per_hour) || 0,
    },
    missDistance: {
      astronomical: parseFloat(ca.miss_distance?.astronomical) || 0,
      km: parseFloat(ca.miss_distance?.kilometers) || 0,
      miles: parseFloat(ca.miss_distance?.miles) || 0,
    },
    orbitingBody: ca.orbiting_body || 'Earth',
  }));
};

// Helper: save a single raw NASA NEO object to DB
const upsertNEO = async (neo, closeApproachOverrides) => {
  let closeApproachDates = closeApproachOverrides || mapCloseApproachData(neo.close_approach_data);

  // If new close approach data is empty, preserve existing DB data
  if (closeApproachDates.length === 0) {
    const existing = await NEO.findOne({ neoId: neo.id }).lean();
    if (existing?.closeApproachDates?.length > 0) {
      closeApproachDates = existing.closeApproachDates;
    }
  }

  const riskScore = calculateRiskScore({
    is_potentially_hazardous_asteroid: neo.is_potentially_hazardous_asteroid,
    estimated_diameter: neo.estimated_diameter,
    closeApproachDates,
  });

  const updateFields = {
    neoId: neo.id,
    name: neo.name,
    isPotentiallyHazardous: neo.is_potentially_hazardous_asteroid,
    estimatedDiameter: {
      min: neo.estimated_diameter?.meters?.estimated_diameter_min,
      max: neo.estimated_diameter?.meters?.estimated_diameter_max,
      unit: 'meters'
    },
    absoluteMagnitude: neo.absolute_magnitude_h,
    orbitalData: neo.orbital_data ? {
      semiMajorAxis: parseFloat(neo.orbital_data.semi_major_axis) || null,
      eccentricity: parseFloat(neo.orbital_data.eccentricity) || null,
      inclination: parseFloat(neo.orbital_data.inclination) || null,
      ascendingNodeLongitude: parseFloat(neo.orbital_data.ascending_node_longitude) || null,
      perihelionArgument: parseFloat(neo.orbital_data.perihelion_argument) || null,
      meanAnomaly: parseFloat(neo.orbital_data.mean_anomaly) || null,
      meanMotion: parseFloat(neo.orbital_data.mean_motion) || null,
      orbitalPeriod: parseFloat(neo.orbital_data.orbital_period) || null,
      perihelionDistance: parseFloat(neo.orbital_data.perihelion_distance) || null,
      aphelionDistance: parseFloat(neo.orbital_data.aphelion_distance) || null,
      epochOsculation: parseFloat(neo.orbital_data.epoch_osculation) || null
    } : undefined,
    riskScore,
    riskLevel: getRiskLevel(riskScore),
    nasaUrl: neo.nasa_jpl_url,
    lastUpdated: new Date()
  };

  // Only write closeApproachDates if we have data
  if (closeApproachDates.length > 0) {
    updateFields.closeApproachDates = closeApproachDates;
  }

  return NEO.findOneAndUpdate(
    { neoId: neo.id },
    updateFields,
    { upsert: true, new: true }
  );
};

// Fetch NEOs from NASA API (browse + feed for upcoming approaches)
exports.fetchNEOsFromNASA = async (req, res) => {
  try {
    // Fetch browse data (general NEO catalogue)
    const browseResponse = await axios.get(
      `${NASA_NEO_API_URL}/neo/browse?api_key=${NASA_API_KEY}&page=0&size=20`
    );
    const browseNeos = browseResponse.data.near_earth_objects || [];
    const savedNEOs = [];

    for (const neo of browseNeos) {
      const neoDoc = await upsertNEO(neo);
      savedNEOs.push(neoDoc);
    }

    // Also fetch upcoming close approaches from the Feed API (next 7 days)
    try {
      const today = new Date();
      const endDate = new Date(today);
      endDate.setDate(endDate.getDate() + 7);
      const startStr = today.toISOString().slice(0, 10);
      const endStr = endDate.toISOString().slice(0, 10);

      const feedResponse = await axios.get(
        `${NASA_NEO_API_URL}/feed?start_date=${startStr}&end_date=${endStr}&api_key=${NASA_API_KEY}`
      );

      const feedObjects = feedResponse.data.near_earth_objects || {};
      for (const dateKey of Object.keys(feedObjects)) {
        for (const neo of feedObjects[dateKey]) {
          const neoDoc = await upsertNEO(neo);
          // Only add if not already in the list
          if (!savedNEOs.find(n => n.neoId === neoDoc.neoId)) {
            savedNEOs.push(neoDoc);
          }
        }
      }
    } catch (feedErr) {
      console.warn('Feed API fetch failed, continuing with browse data:', feedErr.message);
    }

    // Sort by risk score descending
    savedNEOs.sort((a, b) => b.riskScore - a.riskScore);

    res.json({
      message: 'NEOs fetched and stored successfully',
      count: savedNEOs.length,
      neos: savedNEOs
    });
  } catch (error) {
    // On 429 or any NASA API failure, return cached data from DB
    console.error('NASA API error, falling back to cached data:', error.message);
    try {
      const cachedNEOs = await NEO.find({}).sort('-riskScore').limit(50);
      if (cachedNEOs.length > 0) {
        return res.json({
          message: 'Returned cached NEO data (NASA API temporarily unavailable)',
          count: cachedNEOs.length,
          neos: cachedNEOs
        });
      }
    } catch (dbErr) {
      // ignore DB error, fall through
    }
    res.status(503).json({ error: 'NASA API temporarily unavailable. Please try again later.' });
  }
};

// Get all NEOs with filters
exports.getNEOs = async (req, res) => {
  try {
    const { hazardous, riskLevel, sort = '-riskScore' } = req.query;
    let query = {};

    if (hazardous === 'true') {
      query.isPotentiallyHazardous = true;
    }
    if (riskLevel) {
      query.riskLevel = riskLevel;
    }

    const neos = await NEO.find(query).sort(sort).limit(100);
    res.json(neos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get specific NEO details
exports.getNEOById = async (req, res) => {
  try {
    let neo = await NEO.findOne({ neoId: req.params.neoId });

    // If not found in DB, try fetching from NASA API directly and save it
    if (!neo) {
      try {
        const resp = await axios.get(
          `${NASA_NEO_API_URL}/neo/${req.params.neoId}?api_key=${NASA_API_KEY}`
        );
        const data = resp.data;
        if (data && data.id) {
          const closeApproachDates = mapCloseApproachData(data.close_approach_data);
          const riskScore = calculateRiskScore({ ...data, closeApproachDates });

          neo = await NEO.findOneAndUpdate(
            { neoId: data.id },
            {
              neoId: data.id,
              name: data.name,
              isPotentiallyHazardous: data.is_potentially_hazardous_asteroid,
              estimatedDiameter: {
                min: data.estimated_diameter?.meters?.estimated_diameter_min,
                max: data.estimated_diameter?.meters?.estimated_diameter_max,
                unit: 'meters',
              },
              closeApproachDates,
              absoluteMagnitude: data.absolute_magnitude_h,
              orbitalData: data.orbital_data ? {
                semiMajorAxis: parseFloat(data.orbital_data.semi_major_axis) || null,
                eccentricity: parseFloat(data.orbital_data.eccentricity) || null,
                inclination: parseFloat(data.orbital_data.inclination) || null,
                orbitalPeriod: parseFloat(data.orbital_data.orbital_period) || null,
                perihelionDistance: parseFloat(data.orbital_data.perihelion_distance) || null,
                aphelionDistance: parseFloat(data.orbital_data.aphelion_distance) || null,
              } : undefined,
              riskScore,
              riskLevel: getRiskLevel(riskScore),
              nasaUrl: data.nasa_jpl_url,
              lastUpdated: new Date(),
            },
            { upsert: true, new: true }
          );
        }
      } catch (nasaErr) {
        console.warn('NASA lookup for NEO failed:', nasaErr.message);
        return res.status(404).json({ error: 'NEO not found' });
      }
    }

    if (!neo) {
      return res.status(404).json({ error: 'NEO not found' });
    }

    // If close approach data is empty, try to fetch it from NASA on demand
    if (!neo.closeApproachDates || neo.closeApproachDates.length === 0) {
      try {
        const resp = await axios.get(
          `${NASA_NEO_API_URL}/neo/${neo.neoId}?api_key=${NASA_API_KEY}`
        );
        const data = resp.data;
        const closeApproachDates = mapCloseApproachData(data.close_approach_data);
        if (closeApproachDates.length > 0) {
          const riskScore = calculateRiskScore({ ...data, closeApproachDates });
          neo = await NEO.findOneAndUpdate(
            { neoId: neo.neoId },
            {
              closeApproachDates,
              riskScore,
              riskLevel: getRiskLevel(riskScore),
              lastUpdated: new Date(),
            },
            { new: true }
          );
        }
      } catch (fetchErr) {
        // Non-critical: return what we have
        console.warn('On-demand NEO lookup failed:', fetchErr.message);
      }
    }

    res.json(neo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Watch an asteroid
exports.watchAsteroid = async (req, res) => {
  try {
    const { neoId, neoName } = req.body;
    
    const user = await User.findOneAndUpdate(
      { clerkId: req.user.clerkId },
      {
        $addToSet: {
          watchedAsteroids: {
            neoId,
            name: neoName,
            addedAt: new Date()
          }
        }
      },
      { new: true }
    );

    res.json({ message: 'Asteroid added to watch list', watchedAsteroids: user.watchedAsteroids });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get user's watched asteroids
exports.getWatchedAsteroids = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const watchedNeoIds = user.watchedAsteroids.map(a => a.neoId);
    
    const neos = await NEO.find({ neoId: { $in: watchedNeoIds } });
    res.json(neos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Unwatch asteroid
exports.unwatchAsteroid = async (req, res) => {
  try {
    const { neoId } = req.params;
    
    const user = await User.findOneAndUpdate(
      { clerkId: req.user.clerkId },
      {
        $pull: {
          watchedAsteroids: { neoId }
        }
      },
      { new: true }
    );

    res.json({ message: 'Asteroid removed from watch list', watchedAsteroids: user.watchedAsteroids });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get upcoming close approaches
exports.getUpcomingApproaches = async (req, res) => {
  try {
    const now = new Date();
    const neos = await NEO.find({
      'closeApproachDates.date': { $gte: now }
    }).sort({ 'closeApproachDates.date': 1 }).limit(10);

    res.json(neos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
