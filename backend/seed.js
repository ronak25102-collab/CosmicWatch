// Seed script: Populate MongoDB with realistic NEO data
const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://admin:admin@mongo:27017/hackathon?authSource=admin';

const neoSchema = new mongoose.Schema({}, { strict: false, collection: 'neos' });
const NEO = mongoose.model('NEO', neoSchema);

const sampleNEOs = [
  {
    neoId: "2021277",
    name: "(2021277) 1996 TO5",
    isPotentiallyHazardous: false,
    estimatedDiameter: { min: 1600, max: 3580, unit: "meters" },
    closeApproachDates: [{ date: "2026-Mar-15", relativeVelocity: { kmPerSecond: 15.2, kmPerHour: 54720, milesPerHour: 33997 }, missDistance: { astronomical: 0.32, km: 47878400, miles: 29750000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 16.9,
    riskScore: 15,
    riskLevel: "LOW",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=2021277",
    lastUpdated: new Date()
  },
  {
    neoId: "3542519",
    name: "(3542519) 2010 PK9",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 440, max: 985, unit: "meters" },
    closeApproachDates: [{ date: "2026-Feb-28", relativeVelocity: { kmPerSecond: 22.1, kmPerHour: 79560, milesPerHour: 49432 }, missDistance: { astronomical: 0.048, km: 7180800, miles: 4462000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 19.4,
    riskScore: 65,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3542519",
    lastUpdated: new Date()
  },
  {
    neoId: "2099942",
    name: "99942 Apophis (2004 MN4)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 310, max: 680, unit: "meters" },
    closeApproachDates: [{ date: "2029-Apr-13", relativeVelocity: { kmPerSecond: 7.42, kmPerHour: 26712, milesPerHour: 16600 }, missDistance: { astronomical: 0.00025, km: 37399, miles: 23234 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 19.7,
    orbitalData: { semiMajorAxis: 0.9224, eccentricity: 0.1912, inclination: 3.3313, orbitalPeriod: 323.5 },
    riskScore: 95,
    riskLevel: "CRITICAL",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=99942",
    lastUpdated: new Date()
  },
  {
    neoId: "2101955",
    name: "101955 Bennu (1999 RQ36)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 457, max: 510, unit: "meters" },
    closeApproachDates: [{ date: "2060-Sep-23", relativeVelocity: { kmPerSecond: 6.02, kmPerHour: 21672, milesPerHour: 13467 }, missDistance: { astronomical: 0.005, km: 748000, miles: 464800 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 20.19,
    orbitalData: { semiMajorAxis: 1.1264, eccentricity: 0.2037, inclination: 6.0349, orbitalPeriod: 436.6 },
    riskScore: 80,
    riskLevel: "CRITICAL",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=101955",
    lastUpdated: new Date()
  },
  {
    neoId: "2029075",
    name: "29075 (1950 DA)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 1100, max: 2400, unit: "meters" },
    closeApproachDates: [{ date: "2032-Mar-02", relativeVelocity: { kmPerSecond: 14.5, kmPerHour: 52200, milesPerHour: 32434 }, missDistance: { astronomical: 0.07, km: 10472000, miles: 6507000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 17.55,
    riskScore: 60,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=29075",
    lastUpdated: new Date()
  },
  {
    neoId: "3703080",
    name: "(2014 YD15)",
    isPotentiallyHazardous: false,
    estimatedDiameter: { min: 8, max: 18, unit: "meters" },
    closeApproachDates: [{ date: "2026-Dec-25", relativeVelocity: { kmPerSecond: 9.8, kmPerHour: 35280, milesPerHour: 21920 }, missDistance: { astronomical: 0.42, km: 62832000, miles: 39040000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 26.1,
    riskScore: 5,
    riskLevel: "LOW",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3703080",
    lastUpdated: new Date()
  },
  {
    neoId: "2162173",
    name: "162173 Ryugu (1999 JU3)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 820, max: 900, unit: "meters" },
    closeApproachDates: [{ date: "2031-Dec-08", relativeVelocity: { kmPerSecond: 5.4, kmPerHour: 19440, milesPerHour: 12078 }, missDistance: { astronomical: 0.06, km: 8976000, miles: 5576000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 19.25,
    orbitalData: { semiMajorAxis: 1.1896, eccentricity: 0.1903, inclination: 5.8837, orbitalPeriod: 473.9 },
    riskScore: 55,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=162173",
    lastUpdated: new Date()
  },
  {
    neoId: "2004179",
    name: "4179 Toutatis (1989 AC)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 2450, max: 5400, unit: "meters" },
    closeApproachDates: [{ date: "2028-Nov-05", relativeVelocity: { kmPerSecond: 10.6, kmPerHour: 38160, milesPerHour: 23710 }, missDistance: { astronomical: 0.15, km: 22440000, miles: 13940000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 15.3,
    orbitalData: { semiMajorAxis: 2.5101, eccentricity: 0.6296, inclination: 0.4469, orbitalPeriod: 1452.1 },
    riskScore: 55,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=4179",
    lastUpdated: new Date()
  },
  {
    neoId: "2001566",
    name: "1566 Icarus (1949 MA)",
    isPotentiallyHazardous: false,
    estimatedDiameter: { min: 1000, max: 1400, unit: "meters" },
    closeApproachDates: [{ date: "2027-Jun-14", relativeVelocity: { kmPerSecond: 30.1, kmPerHour: 108360, milesPerHour: 67310 }, missDistance: { astronomical: 0.10, km: 14960000, miles: 9296000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 16.9,
    riskScore: 25,
    riskLevel: "MEDIUM",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=1566",
    lastUpdated: new Date()
  },
  {
    neoId: "3837644",
    name: "(2019 OK)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 57, max: 130, unit: "meters" },
    closeApproachDates: [{ date: "2026-Jul-25", relativeVelocity: { kmPerSecond: 24.5, kmPerHour: 88200, milesPerHour: 54810 }, missDistance: { astronomical: 0.019, km: 2842400, miles: 1765600 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 23.3,
    riskScore: 70,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3837644",
    lastUpdated: new Date()
  },
  {
    neoId: "2363305",
    name: "363305 (2002 NV16)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 200, max: 450, unit: "meters" },
    closeApproachDates: [{ date: "2026-Aug-12", relativeVelocity: { kmPerSecond: 18.7, kmPerHour: 67320, milesPerHour: 41830 }, missDistance: { astronomical: 0.035, km: 5236000, miles: 3253000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 20.8,
    riskScore: 65,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=363305",
    lastUpdated: new Date()
  },
  {
    neoId: "3789471",
    name: "(2017 YZ4)",
    isPotentiallyHazardous: false,
    estimatedDiameter: { min: 5, max: 12, unit: "meters" },
    closeApproachDates: [{ date: "2027-Jan-10", relativeVelocity: { kmPerSecond: 6.9, kmPerHour: 24840, milesPerHour: 15434 }, missDistance: { astronomical: 0.51, km: 76296000, miles: 47408000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 27.5,
    riskScore: 0,
    riskLevel: "LOW",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3789471",
    lastUpdated: new Date()
  },
  {
    neoId: "2153201",
    name: "153201 (2000 WO107)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 370, max: 820, unit: "meters" },
    closeApproachDates: [{ date: "2026-Nov-29", relativeVelocity: { kmPerSecond: 25.9, kmPerHour: 93240, milesPerHour: 57933 }, missDistance: { astronomical: 0.029, km: 4339600, miles: 2696000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 19.6,
    riskScore: 70,
    riskLevel: "HIGH",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=153201",
    lastUpdated: new Date()
  },
  {
    neoId: "3986741",
    name: "(2020 FK)",
    isPotentiallyHazardous: false,
    estimatedDiameter: { min: 25, max: 56, unit: "meters" },
    closeApproachDates: [{ date: "2026-Mar-22", relativeVelocity: { kmPerSecond: 12.3, kmPerHour: 44280, milesPerHour: 27511 }, missDistance: { astronomical: 0.28, km: 41888000, miles: 26024000 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 24.8,
    riskScore: 10,
    riskLevel: "LOW",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3986741",
    lastUpdated: new Date()
  },
  {
    neoId: "2137032",
    name: "137032 (1998 UO1)",
    isPotentiallyHazardous: true,
    estimatedDiameter: { min: 800, max: 1800, unit: "meters" },
    closeApproachDates: [{ date: "2029-Jan-17", relativeVelocity: { kmPerSecond: 13.2, kmPerHour: 47520, milesPerHour: 29527 }, missDistance: { astronomical: 0.008, km: 1196800, miles: 743500 }, orbitingBody: "Earth" }],
    absoluteMagnitude: 18.2,
    orbitalData: { semiMajorAxis: 1.624, eccentricity: 0.456, inclination: 9.45, orbitalPeriod: 755.8 },
    riskScore: 85,
    riskLevel: "CRITICAL",
    nasaUrl: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=137032",
    lastUpdated: new Date()
  }
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    
    let inserted = 0;
    for (const neo of sampleNEOs) {
      await NEO.findOneAndUpdate({ neoId: neo.neoId }, neo, { upsert: true });
      inserted++;
    }
    
    const count = await NEO.countDocuments();
    console.log(`Seeded ${inserted} NEOs. Total in DB: ${count}`);
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  }
}

seed();
