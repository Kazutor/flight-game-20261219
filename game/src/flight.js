// Flight model and sortie rules: throttle, pitch and bank with real
// trade-offs — climbing bleeds speed, diving gains it, a stall drops the
// nose, fuel burns with throttle, and the landing is graded, not given.

import { RINGS, RUNWAY, SORTIE, START } from "./config.js";
import { terrainHeight } from "./world.js";

const DEG = Math.PI / 180;

export function newSortie(seed) {
  return {
    mode: "start",           // start | fly | landed | crashed | timeout
    paused: false,
    seed,
    x: START.x, y: START.y, z: START.z,
    heading: START.headingDeg * DEG,
    pitch: 0, roll: 0,
    speedKt: START.speedKt,
    throttle: 0.66,
    verticalMs: 0,
    flaps: false, gear: true,
    fuel: SORTIE.fuelStart,
    hull: 100,
    timeLeft: SORTIE.timeLimit,
    elapsed: 0,
    ringIndex: 0,
    ringsHit: 0,
    score: 0,
    message: "",
    messageUntil: 0,
    warning: "",
    grade: "",
    touchdown: null,
    shake: 0,
    propAngle: 0,
    prevRingSide: null,
    bestCentre: 0,
  };
}

export function headingDeg(s) {
  return ((s.heading / DEG) % 360 + 360) % 360;
}

export function forwardVector(s) {
  const cp = Math.cos(s.pitch);
  return { x: Math.sin(s.heading) * cp, y: Math.sin(s.pitch), z: Math.cos(s.heading) * cp };
}

export function targetPoint(s) {
  if (s.ringIndex < RINGS.length) {
    const r = RINGS[s.ringIndex];
    return { x: r.x, y: r.alt, z: r.z, label: `RING ${s.ringIndex + 1} · ${r.name}` };
  }
  return { x: RUNWAY.cx, y: 26, z: RUNWAY.cz + RUNWAY.halfLength, label: "RUNWAY 18 · LAND SOUTH" };
}

export function distanceToTarget(s) {
  const t = targetPoint(s);
  return Math.hypot(t.x - s.x, t.y - s.y, t.z - s.z);
}

function say(s, text, seconds) {
  s.message = text;
  s.messageUntil = s.elapsed + seconds;
}

// input: { pitch: -1..1 (up positive), roll: -1..1 (right bank positive),
//          throttleDelta, brake }
export function stepFlight(s, input, dt) {
  if (s.mode !== "fly" || s.paused) return;
  s.elapsed += dt;
  s.timeLeft = Math.max(0, SORTIE.timeLimit - s.elapsed);
  s.propAngle += dt * (14 + s.throttle * 46);

  // Throttle lever and fuel burn: full power is fast and thirsty.
  s.throttle = Math.min(1, Math.max(0, s.throttle + input.throttleDelta * dt));
  const burn = (0.20 + 0.42 * s.throttle) * dt;
  s.fuel = Math.max(0, s.fuel - burn);
  const power = s.fuel > 0 ? s.throttle : 0;

  // Bank turns the aircraft; pitch is damped toward the stick.
  const targetRoll = input.roll * 0.92;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.4);
  const turnRate = Math.tan(s.roll) * 9.81 / Math.max(28, s.speedKt * 0.9);
  s.heading += turnRate * dt * 1.55;

  const stalled = s.speedKt < SORTIE.stallKt;
  const targetPitch = stalled ? -0.34 : input.pitch * 0.42;
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * (stalled ? 1.6 : 2.6));

  // Energy: thrust, drag, gravity along the flight path, flap/gear drag.
  const drag = 0.00042 * s.speedKt * s.speedKt + (s.flaps ? 3.2 : 0) + (s.gear ? 1.1 : 0);
  const accel = power * 26 - drag - Math.sin(s.pitch) * 34 - (input.brake ? 9 : 0);
  s.speedKt = Math.min(SORTIE.maxKt, Math.max(28, s.speedKt + accel * dt));

  const speedMs = s.speedKt * 0.9; // arcade metres: a 118 kt cruise covers ground
  const f = forwardVector(s);
  const liftFade = stalled ? 0.35 : 1;
  s.verticalMs = f.y * speedMs * liftFade - (stalled ? 7.5 : 0);
  s.x += f.x * speedMs * dt;
  zMove(s, f, speedMs, dt);
  s.y += s.verticalMs * dt;
  s.y = Math.min(980, s.y);

  s.shake = s.speedKt > SORTIE.overspeedKt ? Math.min(1, s.shake + dt * 2) : Math.max(0, s.shake - dt * 3);
  if (s.shake > 0.4) s.hull = Math.max(0, s.hull - dt * 1.6);

  s.warning = stalled ? "STALL — NOSE DOWN, ADD POWER"
    : s.speedKt > SORTIE.overspeedKt ? "OVERSPEED — THROTTLE BACK"
    : s.fuel <= 0 ? "FUEL EMPTY — GLIDE FOR THE FIELD"
    : s.fuel < 16 ? "LOW FUEL"
    : s.timeLeft < 30 ? "CLOCK RUNNING OUT" : "";

  checkRing(s);
  checkGround(s);
  if (s.mode === "fly" && s.timeLeft <= 0) {
    s.mode = "timeout";
    say(s, "The sortie clock ran out over the Ember Coast.", 99);
  }
  if (s.mode === "fly" && s.hull <= 0) {
    s.mode = "crashed";
    say(s, "The airframe gave up. The coast keeps the wreck.", 99);
  }
}

function zMove(s, f, speedMs, dt) {
  s.z += f.z * speedMs * dt;
}

function ringNormal(index) {
  const here = RINGS[index];
  const prev = index === 0 ? { x: START.x, z: START.z } : RINGS[index - 1];
  const next = index + 1 < RINGS.length ? RINGS[index + 1]
    : { x: RUNWAY.cx, z: RUNWAY.cz + RUNWAY.halfLength };
  const dx = (here.x - prev.x) + (next.x - here.x);
  const dz = (here.z - prev.z) + (next.z - here.z);
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}

function checkRing(s) {
  if (s.ringIndex >= RINGS.length) return;
  const ring = RINGS[s.ringIndex];
  const n = ringNormal(s.ringIndex);
  const side = (s.x - ring.x) * n.x + (s.z - ring.z) * n.z;
  const crossed = s.prevRingSide !== null && s.prevRingSide < 0 && side >= 0;
  s.prevRingSide = side;
  if (!crossed) return;
  const offCentre = Math.hypot(s.x - ring.x, s.y - ring.alt, s.z - ring.z);
  if (offCentre <= SORTIE.ringRadius) {
    const centreBonus = Math.round(500 * (1 - offCentre / SORTIE.ringRadius));
    s.score += SORTIE.ringBaseScore + centreBonus;
    s.bestCentre = Math.max(s.bestCentre, centreBonus);
    s.ringsHit += 1;
    s.ringIndex += 1;
    s.prevRingSide = null;
    if (s.ringIndex >= RINGS.length) {
      say(s, `ALL 12 RINGS! +${SORTIE.ringBaseScore + centreBonus} — now land south on Runway 18. Gear G, flaps F.`, 5);
    } else {
      say(s, `RING ${s.ringsHit}/12 · ${ring.name} +${SORTIE.ringBaseScore + centreBonus}${centreBonus > 380 ? " · DEAD CENTRE!" : ""}`, 3.2);
    }
  } else if (offCentre <= SORTIE.ringRadius * 2.1) {
    say(s, `MISSED ${ring.name} by ${Math.round(offCentre - SORTIE.ringRadius)} m — circle back through the ring.`, 3.2);
  }
}

function overRunway(s) {
  return Math.abs(s.x - RUNWAY.cx) <= RUNWAY.halfWidth + 14
    && Math.abs(s.z - RUNWAY.cz) <= RUNWAY.halfLength + 30;
}

function checkGround(s) {
  const ground = terrainHeight(s.x, s.z);
  const clearance = s.y - Math.max(ground, 0);
  if (clearance > 5) return;
  const sink = s.verticalMs;
  if (s.ringIndex >= RINGS.length && overRunway(s)) {
    if (s.speedKt > SORTIE.landingMaxKt) {
      s.hull = Math.max(0, s.hull - 22);
      s.y = Math.max(ground, 0) + 26;
      s.pitch = Math.max(s.pitch, 0.10);
      say(s, `TOO FAST at ${Math.round(s.speedKt)} kt — bounced! Go around, land under ${SORTIE.landingMaxKt} kt.`, 4);
      return;
    }
    if (sink < SORTIE.hardSinkMs) {
      s.hull = Math.max(0, s.hull - 34);
      s.y = Math.max(ground, 0) + 18;
      say(s, `HARD ARRIVAL — sink ${Math.abs(sink).toFixed(1)} m/s bent the gear. Climb and retry softer.`, 4);
      return;
    }
    finishLanding(s, sink);
    return;
  }
  if (clearance <= 1.5) {
    if (sink < -13 || s.speedKt > 165 || Math.abs(s.roll) > 0.85) {
      s.mode = "crashed";
      s.y = Math.max(ground, 0) + 2;
      say(s, ground <= 0.6 ? "Ditched in the Ember Sea." : "Flew into the Ember Coast hills.", 99);
    } else {
      s.hull = Math.max(0, s.hull - 16);
      s.y = Math.max(ground, 0) + 22;
      s.pitch = Math.max(s.pitch, 0.12);
      say(s, "TERRAIN SCRAPE — hull damaged, climb away!", 3.4);
    }
  }
}

function finishLanding(s, sink) {
  const centreOff = Math.abs(s.x - RUNWAY.cx);
  const southbound = Math.abs(((headingDeg(s) - 180 + 540) % 360) - 180) < 38;
  let points = 0;
  points += Math.max(0, 700 - Math.abs(s.speedKt - 88) * 9);   // sweet spot 88 kt
  points += Math.max(0, 600 + sink * 70);                      // gentle sink
  points += Math.max(0, 500 - centreOff * 9);                  // centreline
  points += s.gear ? 200 : -600;                               // wheels help
  points += southbound ? 200 : -400;                           // Runway 18 means south
  s.grade = points >= 1750 ? "S" : points >= 1400 ? "A" : points >= 1000 ? "B" : "C";
  const gradeBonus = { S: 2000, A: 1500, B: 1000, C: 500 }[s.grade];
  s.touchdown = {
    speedKt: Math.round(s.speedKt), sinkMs: Math.abs(sink),
    centreOff: Math.round(centreOff), gear: s.gear, southbound,
  };
  s.score += gradeBonus + Math.round(s.timeLeft) * 10 + Math.round(s.fuel) * 20 + Math.round(s.hull) * 10;
  s.mode = "landed";
  s.y = Math.max(terrainHeight(s.x, s.z), 0) + 4;
  s.pitch = 0; s.roll *= 0.2;
  say(s, `TOUCHDOWN — grade ${s.grade} landing on Runway 18.`, 99);
}
