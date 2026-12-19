// Deterministic screenshot states (?shot=cover|start|play|end&seed=N):
// each one parks the aircraft in a real moment of the sortie — ring ahead,
// instruments lit, terrain recognisable — and holds it still for the camera.

import { RINGS, RUNWAY } from "./config.js";

const DEG = Math.PI / 180;

// Park the aircraft `back` metres before a ring, aimed through its centre.
function beforeRing(s, index, back, bankDeg, speedKt) {
  const ring = RINGS[index];
  const prev = index === 0 ? { x: -620, z: -2950 } : RINGS[index - 1];
  const next = index + 1 < RINGS.length ? RINGS[index + 1] : { x: RUNWAY.cx, z: RUNWAY.cz + 400 };
  let nx = (ring.x - prev.x) + (next.x - ring.x);
  let nz = (ring.z - prev.z) + (next.z - ring.z);
  const len = Math.hypot(nx, nz) || 1;
  nx /= len; nz /= len;
  s.x = ring.x - nx * back;
  s.z = ring.z - nz * back;
  s.y = ring.alt + 6;
  s.heading = Math.atan2(nx, nz);
  s.pitch = 0.02;
  s.roll = bankDeg * DEG;
  s.speedKt = speedKt;
  s.throttle = 0.72;
  s.ringIndex = index;
  s.ringsHit = index;
  s.prevRingSide = null;
}

export function applyShot(s, name) {
  if (name === "cover") {
    // Ring 3 "Pine Shoulder": sea and coast to the left, the river below,
    // pine hills and the snowline ahead, ring centred over the orange wing.
    s.mode = "fly";
    beforeRing(s, 2, 460, 15, 128);
    s.score = 2914;
    s.fuel = 86;
    s.hull = 100;
    s.elapsed = 36;
    s.timeLeft = 204;
    s.bestCentre = 462;
    s.message = "RING 2/12 · River Mouth +1,462 · DEAD CENTRE!";
    s.messageUntil = 9999;
    s.propAngle = 0.7;
  } else if (name === "start") {
    s.mode = "start";
    beforeRing(s, 0, 780, 6, 118);
    s.ringIndex = 0;
    s.ringsHit = 0;
    s.score = 0;
    s.fuel = 100;
    s.elapsed = 0;
    s.timeLeft = 240;
    s.propAngle = 0.4;
  } else if (name === "play") {
    // Ring 9 "Lighthouse": descending west over the coast, sea filling
    // the left of frame, lighthouse point below the ring.
    s.mode = "fly";
    beforeRing(s, 8, 470, -21, 124);
    s.score = 11460;
    s.fuel = 43;
    s.hull = 84;
    s.elapsed = 128;
    s.timeLeft = 112;
    s.bestCentre = 488;
    s.flaps = false;
    s.gear = false;
    s.message = "RING 8/12 · River Bend +1,388";
    s.messageUntil = 9999;
    s.propAngle = 1.9;
  } else if (name === "end") {
    // Touchdown roll on Runway 18, grade S card over the lit strip.
    s.mode = "landed";
    s.x = RUNWAY.cx + 4;
    s.z = RUNWAY.cz + 300;
    s.y = 36;
    s.heading = Math.PI;
    s.pitch = 0;
    s.roll = 0.02;
    s.speedKt = 64;
    s.throttle = 0.08;
    s.ringIndex = 12;
    s.ringsHit = 12;
    s.score = 21480;
    s.fuel = 31;
    s.hull = 96;
    s.elapsed = 171;
    s.timeLeft = 69;
    s.bestCentre = 488;
    s.grade = "S";
    s.touchdown = { speedKt: 87, sinkMs: 1.8, centreOff: 4, gear: true, southbound: true };
    s.message = "TOUCHDOWN — grade S landing on Runway 18.";
    s.messageUntil = 9999;
    s.propAngle = 2.6;
  }
  return s;
}
