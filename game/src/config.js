// Ember Coast Ring Run — course, aircraft limits and palette.
// One dawn sortie: thread 12 rings around the Ember Coast circuit
// (sea, beach, river, harbour town, pine hills, snow peaks), then land
// southbound on Runway 18 before the 240 s clock and 100 fuel run out.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SORTIE = {
  timeLimit: 240,        // seconds on the sortie clock
  fuelStart: 100,        // fuel units; full throttle burns ~0.6/s
  ringRadius: 58,        // metres; centre hits pay up to +500 bonus
  ringBaseScore: 1000,
  stallKt: 55,           // below this the nose drops and lift fades
  overspeedKt: 190,      // above this the airframe shakes and takes damage
  cruiseKt: 118,
  maxKt: 215,
  landingMaxKt: 150,     // faster than this a touchdown bounces
  hardSinkMs: -9,        // sink rate that bends the gear
};

export const START = { x: -620, y: 252, z: -2950, headingDeg: 4, speedKt: 118 };

// The 12 rings, in order. alt is metres above sea level; the course climbs
// from the coast to the peaks (ring 6) and descends back to the field.
export const RINGS = [
  { x: -500, z: -1900, alt: 252, name: "Harbour Gate" },
  { x: 0,    z: -1150, alt: 292, name: "River Mouth" },
  { x: 600,  z: -500,  alt: 342, name: "Pine Shoulder" },
  { x: 1150, z: 250,   alt: 412, name: "Ember Ridge" },
  { x: 1650, z: 1000,  alt: 492, name: "Snowline" },
  { x: 1550, z: 1800,  alt: 542, name: "Summit Turn" },
  { x: 850,  z: 2400,  alt: 452, name: "West Descent" },
  { x: 100,  z: 2250,  alt: 362, name: "River Bend" },
  { x: -550, z: 1650,  alt: 302, name: "Lighthouse" },
  { x: -850, z: 850,   alt: 262, name: "Open Sea" },
  { x: -700, z: 50,    alt: 232, name: "Breakwater" },
  { x: -450, z: -700,  alt: 212, name: "Final Approach" },
];

// Runway 18: 800 m of asphalt running north-south beside the harbour,
// landed heading south (180 degrees). Threshold is the north end.
export const RUNWAY = {
  cx: -450, cz: -1750, halfWidth: 46, halfLength: 400, headingDeg: 180,
};

export const LIGHTHOUSE = { x: -980, z: 1420 };
export const TOWN = { x: -260, z: -2050 };

export const PALETTE = {
  skyTop: "#27356b",
  skyMid: "#7d6aa8",
  skyLow: "#f2a56b",
  horizon: "#f7c489",
  sun: "#ffd98a",
  seaDeep: "#1d4e63",
  seaShallow: "#2e7d8c",
  sand: "#e8cf9e",
  grass: "#6f9e4a",
  grassDry: "#a8a856",
  forest: "#2f6136",
  rock: "#8a7a86",
  snow: "#f6e8ee",
  river: "#3a8fa8",
  ring: "#ffb02e",
  ringHot: "#ffe08a",
  planeBody: "#e8641e",
  planeTrim: "#173f4f",
  planeWing: "#f4ead8",
  ink: "#10182e",
  panel: "rgba(13,20,38,0.88)",
  amber: "#ffc857",
  mint: "#7bf1c0",
  danger: "#ff5a4e",
};
