const axios = require('axios');
const NEO = require('../models/NEO');
const User = require('../models/User');
const Alert = require('../models/Alert');
const cron = require('node-cron');

const NASA_API_KEY = process.env.NASA_API_KEY || 'DEMO_KEY';
const NASA_NEO_API_URL = 'https://api.nasa.gov/neo/rest/v1';

// Socket.io instance – set during init
let _io = null;

// ── helpers ────────────────────────────────────────────────────────────

/** Map raw NASA close-approach array → our DB schema */
const mapCloseApproach = (arr) =>
  (arr || []).map((ca) => ({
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

// Fetch data from NASA API (browse + feed)
const fetchNEOData = async () => {
  try {
    const randomPage = Math.floor(Math.random() * 676); // NASA has ~676 pages of NEO data
    
    const response = await axios.get(
      `${NASA_NEO_API_URL}/neo/browse?api_key=${NASA_API_KEY}&page=${randomPage}&size=60`
    );

    const neos = response.data.near_earth_objects || [];
    let enrichedCount = 0;

    for (const neo of neos) {
      let closeApproachDates = mapCloseApproach(neo.close_approach_data);

      // If browse returned empty close approach data, preserve existing DB data
      if (closeApproachDates.length === 0) {
        const existing = await NEO.findOne({ neoId: neo.id }).lean();
        if (existing?.closeApproachDates?.length > 0) {
          closeApproachDates = existing.closeApproachDates;
        }
      }

      // Compute risk using whichever close approach data we have
      const riskSource = {
        ...neo,                       // raw NASA fields
        closeApproachDates,           // DB-format close approach data
      };
      const riskScore = calculateRiskScore(riskSource);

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

      // Only write closeApproachDates if we actually have data
      if (closeApproachDates.length > 0) {
        updateFields.closeApproachDates = closeApproachDates;
      }

      await NEO.findOneAndUpdate(
        { neoId: neo.id },
        updateFields,
        { upsert: true, new: true }
      );
    }

    console.log(`[${new Date().toISOString()}] Successfully fetched ${neos.length} NEOs from browse page ${randomPage}`);
    return true;
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error fetching NEO data:`, error.message);
    return false;
  }
};

// Fetch upcoming close approaches from Feed API
const fetchUpcomingApproaches = async () => {
  try {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 7);
    const startStr = today.toISOString().slice(0, 10);
    const endStr = endDate.toISOString().slice(0, 10);

    const response = await axios.get(
      `${NASA_NEO_API_URL}/feed?start_date=${startStr}&end_date=${endStr}&api_key=${NASA_API_KEY}`
    );

    const feedObjects = response.data.near_earth_objects || {};
    let count = 0;

    for (const dateKey of Object.keys(feedObjects)) {
      for (const neo of feedObjects[dateKey]) {
        const closeApproachDates = mapCloseApproach(neo.close_approach_data);

        // For feed NEOs we always have close approach data, so build the hybrid source
        const riskSource = { ...neo, closeApproachDates };
        const riskScore = calculateRiskScore(riskSource);

        await NEO.findOneAndUpdate(
          { neoId: neo.id },
          {
            neoId: neo.id,
            name: neo.name || neo.name_limited,
            isPotentiallyHazardous: neo.is_potentially_hazardous_asteroid,
            estimatedDiameter: {
              min: neo.estimated_diameter?.meters?.estimated_diameter_min,
              max: neo.estimated_diameter?.meters?.estimated_diameter_max,
              unit: 'meters'
            },
            closeApproachDates,
            absoluteMagnitude: neo.absolute_magnitude_h,
            riskScore,
            riskLevel: getRiskLevel(riskScore),
            nasaUrl: neo.nasa_jpl_url,
            lastUpdated: new Date()
          },
          { upsert: true, new: true }
        );
        count++;
      }
    }

    console.log(`[${new Date().toISOString()}] Successfully fetched ${count} upcoming NEO approaches`);
    return true;
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error fetching upcoming approaches:`, error.message);
    return false;
  }
};

// Rate limiting: DEMO_KEY allows ~30 req/hour, real key allows ~1000/hour
let requestCount = 0;
let lastResetTime = Date.now();
let backoffMs = 0;

const isUsingDemoKey = () => {
  return !NASA_API_KEY || NASA_API_KEY === 'DEMO_KEY';
};

/**
 * Backfill: for NEOs in the DB with empty closeApproachDates,
 * fetch individual NEO data from NASA's lookup API.
 * Rate-limited: processes up to `batchSize` NEOs per call.
 */
const backfillCloseApproachData = async () => {
  try {
    const neosWithoutCA = await NEO.find({
      $or: [
        { closeApproachDates: { $exists: false } },
        { closeApproachDates: { $size: 0 } },
      ],
    }).limit(10); // process 10 per run to avoid rate limits

    if (neosWithoutCA.length === 0) return;

    let filled = 0;
    for (const neo of neosWithoutCA) {
      try {
        const resp = await axios.get(
          `${NASA_NEO_API_URL}/neo/${neo.neoId}?api_key=${NASA_API_KEY}`
        );
        const data = resp.data;
        const closeApproachDates = mapCloseApproach(data.close_approach_data);

        if (closeApproachDates.length > 0) {
          // Compute risk using the enriched data
          const riskScore = calculateRiskScore({
            ...data,
            closeApproachDates,
          });

          await NEO.findOneAndUpdate(
            { neoId: neo.neoId },
            {
              closeApproachDates,
              riskScore,
              riskLevel: getRiskLevel(riskScore),
              lastUpdated: new Date(),
            }
          );
          filled++;
        }

        // Small delay between individual lookups to avoid 429
        await new Promise((r) => setTimeout(r, 1200));
      } catch (err) {
        // skip on error, try next
        if (err.response?.status === 429) break; // stop on rate limit
      }
    }

    if (filled > 0) {
      console.log(`[${new Date().toISOString()}] Backfilled close-approach data for ${filled} NEOs`);
    }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Backfill error:`, error.message);
  }
};

/**
 * Generate alerts for all users whose alert settings match upcoming NEO approaches.
 * Checks each user's maxDistance / minDiameter thresholds against close approach data.
 * Emits real-time Socket.io events to connected users.
 */
const generateAlerts = async () => {
  try {
    const users = await User.find({ 'alertSettings.enableNotifications': true });
    if (users.length === 0) return;

    const now = new Date();
    const sevenDaysOut = new Date(now);
    sevenDaysOut.setDate(sevenDaysOut.getDate() + 7);

    // Find NEOs with close approaches in the next 7 days
    const upcomingNEOs = await NEO.find({
      'closeApproachDates.date': { $gte: now, $lte: sevenDaysOut }
    });

    let totalAlerts = 0;

    for (const user of users) {
      const maxDist = user.alertSettings?.maxDistance || 0.05;
      const minDiam = user.alertSettings?.minDiameter || 140;

      for (const neo of upcomingNEOs) {
        // Check diameter threshold
        const diameter = neo.estimatedDiameter?.max || 0;
        if (diameter < minDiam) continue;

        // Check each upcoming close approach
        for (const approach of neo.closeApproachDates) {
          const approachDate = new Date(approach.date);
          if (approachDate < now || approachDate > sevenDaysOut) continue;

          const missDistAU = approach.missDistance?.astronomical || 999;
          if (missDistAU > maxDist) continue;

          // Check if an alert already exists for this user + NEO + approach date
          const existingAlert = await Alert.findOne({
            userId: user._id,
            neoId: neo.neoId,
            eventDate: approachDate,
          });
          if (existingAlert) continue;

          // Determine severity from risk level
          const severity = neo.riskLevel || 'MEDIUM';

          // Build descriptive message
          const distKm = approach.missDistance?.km
            ? Math.round(approach.missDistance.km).toLocaleString()
            : (missDistAU * 149597870.7).toFixed(0);
          const velocityKmS = approach.relativeVelocity?.kmPerSecond
            ? approach.relativeVelocity.kmPerSecond.toFixed(1)
            : '?';

          const message =
            `🚨 ${neo.name} (${Math.round(diameter)}m diameter) will pass Earth at ${missDistAU.toFixed(4)} AU ` +
            `(~${distKm} km) on ${approachDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} ` +
            `traveling at ${velocityKmS} km/s. Risk level: ${severity}.`;

          const alert = new Alert({
            userId: user._id,
            neoId: neo.neoId,
            neoName: neo.name,
            alertType: 'CLOSE_APPROACH',
            message,
            eventDate: approachDate,
            severity,
            isRead: false,
          });
          await alert.save();
          totalAlerts++;

          // Push real-time notification via Socket.io
          if (_io) {
            _io.to(`user-${user.clerkId}`).emit('new-alert', {
              _id: alert._id,
              neoId: alert.neoId,
              neoName: alert.neoName,
              alertType: alert.alertType,
              message: alert.message,
              eventDate: alert.eventDate,
              severity: alert.severity,
              isRead: false,
              createdAt: alert.createdAt,
            });
          }
        }
      }
    }

    if (totalAlerts > 0) {
      console.log(`[${new Date().toISOString()}] Generated ${totalAlerts} new close-approach alerts`);
    }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Alert generation error:`, error.message);
  }
};

const initializeScheduler = (io) => {
  _io = io; // store socket.io instance for real-time alerts
  const isDemoKey = isUsingDemoKey();
  // DEMO_KEY: 1 request every 5 minutes; real key: every 4 seconds
  const intervalMs = isDemoKey ? 300000 : 4000;
  console.log(`🔄 Initializing NASA NEO API scheduler (${isDemoKey ? 'DEMO_KEY - 12 req/hour' : 'API_KEY - 900 req/hour'})...`);

  // Initial fetch on startup
  setTimeout(async () => {
    await fetchUpcomingApproaches();
    await fetchNEOData();
    // Backfill NEOs missing close approach data
    await backfillCloseApproachData();
    // Generate alerts after initial data load
    await generateAlerts();
  }, 5000);

  // Scheduled fetches
  const scheduleInterval = setInterval(async () => {
    if (backoffMs > 0) {
      console.log(`⏳ Rate-limited, backing off for ${backoffMs / 1000}s`);
      await new Promise(r => setTimeout(r, backoffMs));
      backoffMs = 0;
    }
    requestCount++;
    const success = await fetchNEOData();
    if (!success) {
      // Back off on failure (likely 429)
      backoffMs = isDemoKey ? 600000 : 60000;
    }
  }, intervalMs);

  // Hourly refresh via cron (browse + upcoming feed + backfill + alerts)
  cron.schedule('0 * * * *', async () => {
    console.log('⏰ Hourly full refresh triggered');
    await fetchUpcomingApproaches();
    await fetchNEOData();
    await backfillCloseApproachData();
    await generateAlerts();
  });

  // Backfill every 10 minutes for NEOs missing close approach data
  cron.schedule('*/10 * * * *', async () => {
    await backfillCloseApproachData();
  });

  // Also run alert generation every 15 minutes
  cron.schedule('*/15 * * * *', async () => {
    await generateAlerts();
  });

  console.log('✓ NASA NEO API scheduler started');
};

// Export for use in server
module.exports = { initializeScheduler, fetchNEOData, fetchUpcomingApproaches, backfillCloseApproachData, generateAlerts };
