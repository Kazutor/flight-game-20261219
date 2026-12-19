// HUD and instrument panel: ALT / SPD / HDG always lit, a compass tape,
// four round gauges (airspeed, artificial horizon, altimeter, compass),
// fuel and hull bars, gear/flap lamps, target guide, start and end cards.

import { PALETTE, RINGS, RUNWAY, SORTIE, VIEW_H, VIEW_W } from "./config.js";
import { distanceToTarget, headingDeg, targetPoint } from "./flight.js";
import { project } from "./render.js";

export const START_BUTTON = { x: 74, y: 512, w: 330, h: 62 };
export const RESTART_BUTTON = { x: 153, y: 478, w: 330, h: 56 };

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHud(ctx, s, cam, now, cockpit) {
  drawTopBar(ctx, s);
  drawCompassTape(ctx, s);
  drawTargetGuide(ctx, s, cam, now);
  drawInstrumentPanel(ctx, s, cockpit);
  if (s.message && s.elapsed < s.messageUntil && s.mode === "fly") {
    banner(ctx, s.message, PALETTE.amber, 118);
  }
  if (s.warning && s.mode === "fly" && Math.sin(now * 0.012) > -0.35) {
    banner(ctx, "⚠ " + s.warning, PALETTE.danger, 168);
  }
  if (s.paused && s.mode === "fly") banner(ctx, "PAUSED — P to resume", "#ffffff", VIEW_H / 2 - 90);
}

function banner(ctx, text, color, y) {
  ctx.save();
  ctx.font = `800 25px ${FONT}`;
  const w = ctx.measureText(text).width + 44;
  ctx.fillStyle = "rgba(10,16,32,0.78)";
  roundRect(ctx, VIEW_W / 2 - w / 2, y - 30, w, 44, 12);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, VIEW_W / 2, y);
  ctx.restore();
}

function statBox(ctx, x, y, w, label, value, unit, color) {
  ctx.save();
  ctx.fillStyle = "rgba(10,16,32,0.72)";
  roundRect(ctx, x, y, w, 74, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(label, x + 14, y + 24);
  ctx.fillStyle = color;
  ctx.font = `900 38px ${FONT}`;
  ctx.fillText(value, x + 14, y + 62);
  const vw = ctx.measureText(value).width;
  ctx.fillStyle = "#cfe0ff";
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText(unit, x + 20 + vw, y + 62);
  ctx.restore();
}

function drawTopBar(ctx, s) {
  const altFt = Math.max(0, Math.round(s.y * 3.281));
  statBox(ctx, 22, 18, 196, "ALTITUDE", String(altFt), "ft", "#ffffff");
  statBox(ctx, 230, 18, 196, "AIRSPEED", String(Math.round(s.speedKt)), "kt",
    s.speedKt < SORTIE.stallKt ? PALETTE.danger : "#ffffff");
  statBox(ctx, VIEW_W - 218, 18, 196, "HEADING", String(Math.round(headingDeg(s))).padStart(3, "0") + "°", "", PALETTE.amber);
  // Mission strip under the heading box.
  ctx.save();
  ctx.fillStyle = "rgba(10,16,32,0.72)";
  roundRect(ctx, VIEW_W - 218, 102, 196, 118, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.4)";
  ctx.stroke();
  ctx.textAlign = "left";
  const rows = [
    ["RINGS", `${s.ringsHit} / 12`],
    ["SCORE", s.score.toLocaleString("en-US")],
    ["CLOCK", `${Math.floor(s.timeLeft / 60)}:${String(Math.floor(s.timeLeft % 60)).padStart(2, "0")}`],
    ["FUEL", `${Math.ceil(s.fuel)}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 130 + i * 26;
    ctx.fillStyle = "#9fb4d8";
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(label, VIEW_W - 202, y);
    ctx.fillStyle = label === "FUEL" && s.fuel < 16 ? PALETTE.danger : "#ffffff";
    ctx.font = `900 19px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(value, VIEW_W - 38, y);
    ctx.textAlign = "left";
  });
  ctx.restore();
}

function drawCompassTape(ctx, s) {
  const hdg = headingDeg(s);
  const cx = VIEW_W / 2, y = 20, w = 430, h = 52;
  ctx.save();
  ctx.fillStyle = "rgba(10,16,32,0.72)";
  roundRect(ctx, cx - w / 2, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(cx - w / 2 + 6, y, w - 12, h);
  ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.4;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + h - 6);
    ctx.lineTo(x, y + h - (major ? 20 : 13));
    ctx.stroke();
    if (major) {
      const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[deg] || String(deg / 10);
      ctx.fillStyle = deg % 90 === 0 ? PALETTE.amber : "#dbe7ff";
      ctx.font = `900 ${deg % 90 === 0 ? 21 : 16}px ${FONT}`;
      ctx.fillText(label, x, y + 24);
    }
  }
  ctx.restore();
  // Fixed lubber line + target bearing bug.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(cx, y + h + 2); ctx.lineTo(cx - 9, y + h + 16); ctx.lineTo(cx + 9, y + h + 16);
  ctx.closePath(); ctx.fill();
  const t = targetPoint(s);
  const bearing = ((Math.atan2(t.x - s.x, t.z - s.z) * 180 / Math.PI) + 360) % 360;
  let rel = ((bearing - hdg + 540) % 360) - 180;
  rel = Math.max(-58, Math.min(58, rel));
  ctx.fillStyle = PALETTE.mint;
  ctx.beginPath();
  ctx.arc(cx + rel * 3.4, y + h - 6, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawTargetGuide(ctx, s, cam, now) {
  if (s.mode !== "fly") return;
  const t = targetPoint(s);
  const p = project(cam, t.x, t.y, t.z);
  const dist = Math.round(distanceToTarget(s));
  ctx.save();
  ctx.font = `900 21px ${FONT}`;
  ctx.textAlign = "center";
  if (p && p.x > 70 && p.x < VIEW_W - 70 && p.y > 90 && p.y < VIEW_H - 170) {
    const label = `${t.label} · ${dist} m`;
    const w = ctx.measureText(label).width + 30;
    ctx.fillStyle = "rgba(10,16,32,0.7)";
    roundRect(ctx, p.x - w / 2, p.y + 86, w, 34, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.ringHot;
    ctx.fillText(label, p.x, p.y + 110);
  } else {
    // Off-screen: a pulsing arrow on the screen edge points the way.
    const bearing = Math.atan2(t.x - s.x, t.z - s.z);
    const rel = bearing - s.heading;
    const ex = VIEW_W / 2 + Math.sin(rel) * (VIEW_W / 2 - 92);
    const ey = VIEW_H / 2 - Math.cos(rel) * 210;
    ctx.translate(ex, ey);
    ctx.rotate(rel);
    const pulse = 1 + 0.12 * Math.sin(now * 0.008);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.ring;
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(20, 16); ctx.lineTo(0, 6); ctx.lineTo(-20, 16);
    ctx.closePath(); ctx.fill();
    ctx.rotate(-rel);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(`${dist} m`, 0, 44);
  }
  ctx.restore();
}

function gauge(ctx, cx, cy, r, label, valueText, fraction, color) {
  ctx.save();
  ctx.fillStyle = "#0d1526";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.8)";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r - 13 : r - 8;
    ctx.strokeStyle = "#dbe7ff";
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + Math.min(1, Math.max(0, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 12), cy + Math.sin(na) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(label, cx, cy + r - 22);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText(valueText, cx, cy + r - 4);
  ctx.restore();
}

function horizonGauge(ctx, cx, cy, r, s) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll);
  const pitchPx = s.pitch * r * 1.15;
  ctx.fillStyle = "#4a86b8";
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r * 1.6, pitchPx - 1.6, r * 3.2, 3.2);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(255,200,87,0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 30, cy);
  ctx.stroke();
  ctx.fillStyle = "#dbe7ff";
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("HORIZON", cx, cy + r - 8);
  ctx.restore();
}

function bar(ctx, x, y, w, label, fraction, color) {
  ctx.save();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = color;
  if (fraction > 0.01) {
    roundRect(ctx, x, y, Math.max(13, w * Math.min(1, fraction)), 13, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawInstrumentPanel(ctx, s, cockpit) {
  const w = cockpit ? 980 : 860;
  const x = VIEW_W / 2 - w / 2, y = VIEW_H - 132, h = 124;
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.65)";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  const cy = y + 54, r = 48;
  const gx = cockpit ? [x + 92, x + 252, x + 412, x + 572] : [x + 84, x + 228, x + 372, x + 516];
  gauge(ctx, gx[0], cy, r, "KNOTS", String(Math.round(s.speedKt)), s.speedKt / 220,
    s.speedKt < SORTIE.stallKt ? PALETTE.danger : PALETTE.amber);
  horizonGauge(ctx, gx[1], cy, r, s);
  gauge(ctx, gx[2], cy, r, "ALT FT", String(Math.max(0, Math.round(s.y * 3.281))), (s.y * 3.281 % 1000) / 1000, PALETTE.mint);
  gauge(ctx, gx[3], cy, r, "HEADING", String(Math.round(headingDeg(s))).padStart(3, "0") + "°", headingDeg(s) / 360, "#ffffff");
  const bx = x + w - 252;
  bar(ctx, bx, y + 30, 216, `FUEL ${Math.ceil(s.fuel)}`, s.fuel / 100,
    s.fuel < 16 ? PALETTE.danger : PALETTE.amber);
  bar(ctx, bx, y + 66, 216, `HULL ${Math.ceil(s.hull)}`, s.hull / 100,
    s.hull < 35 ? PALETTE.danger : PALETTE.mint);
  // Throttle lever + gear/flap lamps.
  ctx.fillStyle = "#9fb4d8";
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("THROTTLE", bx, y + 96);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, bx + 86, y + 84, 130, 13, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.ring;
  roundRect(ctx, bx + 86, y + 84, Math.max(13, 130 * s.throttle), 13, 6);
  ctx.fill();
  lamp(ctx, gx[1] - 52, y + 116, "GEAR", s.gear);
  lamp(ctx, gx[1] + 28, y + 116, "FLAPS", s.flaps);
  ctx.fillStyle = "#9fb4d8";
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("F flaps · G gear · C camera · R restart", x + w - 18, y + 116);
  ctx.restore();
}

function lamp(ctx, x, y, label, on) {
  ctx.save();
  ctx.fillStyle = on ? PALETTE.mint : "rgba(255,255,255,0.22)";
  ctx.beginPath(); ctx.arc(x, y - 4, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = on ? "#ffffff" : "#8fa3c4";
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(label, x + 11, y);
  ctx.restore();
}

// Course map: coast circuit with ring numbers and the runway.
export function drawMinimap(ctx, s, x, y, size) {
  const minX = -1500, maxX = 2300, minZ = -3400, maxZ = 3000;
  const mx = (wx) => x + ((wx - minX) / (maxX - minX)) * size;
  const my = (wz) => y + size - ((wz - minZ) / (maxZ - minZ)) * size;
  ctx.save();
  ctx.fillStyle = "rgba(10,20,38,0.85)";
  roundRect(ctx, x, y, size, size, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,200,87,0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x + 4, y + 4, size - 8, size - 8);
  ctx.clip();
  // Sea west, land east, rough coast.
  ctx.fillStyle = "#1d4e63";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "#4a7a44";
  ctx.beginPath();
  ctx.moveTo(mx(-620), y);
  for (let z = maxZ; z >= minZ; z -= 320) {
    ctx.lineTo(mx(-620 + 340 * Math.sin(z * 0.00042) + 180 * Math.sin(z * 0.00125 + 1.7)), my(z));
  }
  ctx.lineTo(x + size, y + size);
  ctx.lineTo(x + size, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(232,238,242,0.85)";
  ctx.beginPath();
  ctx.ellipse(mx(2150), my(900), size * 0.07, size * 0.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Course line.
  ctx.strokeStyle = "rgba(255,214,120,0.85)";
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  RINGS.forEach((ring, i) => {
    if (i === 0) ctx.moveTo(mx(ring.x), my(ring.z));
    else ctx.lineTo(mx(ring.x), my(ring.z));
  });
  ctx.lineTo(mx(RUNWAY.cx), my(RUNWAY.cz + RUNWAY.halfLength));
  ctx.stroke();
  ctx.setLineDash([]);
  RINGS.forEach((ring, i) => {
    ctx.fillStyle = i < s.ringIndex ? PALETTE.mint : i === s.ringIndex ? PALETTE.ring : "#ffffff";
    ctx.beginPath(); ctx.arc(mx(ring.x), my(ring.z), i === s.ringIndex ? 9 : 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#10182e";
    ctx.font = `900 10px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), mx(ring.x), my(ring.z) + 3.5);
  });
  // Runway strip.
  ctx.fillStyle = "#2c3140";
  ctx.fillRect(mx(RUNWAY.cx) - 5, my(RUNWAY.cz + RUNWAY.halfLength), 10,
    my(RUNWAY.cz - RUNWAY.halfLength) - my(RUNWAY.cz + RUNWAY.halfLength));
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 13px ${FONT}`;
  ctx.fillText("RWY 18", mx(RUNWAY.cx) + 34, my(RUNWAY.cz));
  // Aircraft arrow.
  ctx.save();
  ctx.translate(mx(s.x), my(s.z));
  ctx.rotate(s.heading);
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.lineTo(-9, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#dbe7ff";
  ctx.font = `800 14px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("EMBER COAST CIRCUIT · N ↑", x + 14, y + 24);
  ctx.restore();
}

export function drawStartCard(ctx, s) {
  ctx.save();
  ctx.fillStyle = "rgba(9,14,30,0.82)";
  roundRect(ctx, 44, 118, 500, 468, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText("DAWN SORTIE · EMBER COAST", 74, 162);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 47px ${FONT}`;
  ctx.fillText("EMBER COAST", 74, 212);
  ctx.fillText("RING RUN", 74, 262);
  ctx.fillStyle = "#dbe7ff";
  ctx.font = `600 20px ${FONT}`;
  const lines = [
    "Thread 12 glowing rings — harbour, river,",
    "pine ridge, snowline, lighthouse — then land",
    "south on Runway 18. 240 seconds, 100 fuel.",
    "Centre hits pay +500. Stall below 55 kt.",
    "",
    "↑↓ / W S pitch      ←→ / A D bank",
    "Shift / Ctrl throttle    mouse steers",
    "Space brake · F flaps · G gear · C camera",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 74, 302 + i * 27));
  // Start button.
  ctx.fillStyle = PALETTE.planeBody;
  roundRect(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 27px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("▶  TAKE OFF", START_BUTTON.x + START_BUTTON.w / 2, START_BUTTON.y + 41);
  ctx.restore();
  drawMinimap(ctx, s, VIEW_W - 356, 238, 322);
}

export function drawEndCard(ctx, s) {
  const landed = s.mode === "landed";
  ctx.save();
  // Card sits left so the aircraft and the runway stay in frame beside it.
  ctx.translate(-322, 0);
  ctx.fillStyle = "rgba(9,14,30,0.86)";
  roundRect(ctx, VIEW_W / 2 - 292, 84, 584, 466, 22);
  ctx.fill();
  ctx.strokeStyle = landed ? PALETTE.mint : PALETTE.danger;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = landed ? PALETTE.mint : PALETTE.danger;
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText(landed ? "SORTIE COMPLETE" : s.mode === "timeout" ? "OUT OF TIME" : "SORTIE LOST", VIEW_W / 2, 130);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 48px ${FONT}`;
  ctx.fillText(landed ? `GRADE ${s.grade} LANDING` : s.mode === "timeout" ? "CLOCK EXPIRED" : "AIRCRAFT DOWN", VIEW_W / 2, 186);
  ctx.fillStyle = "#dbe7ff";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(s.message, VIEW_W / 2, 224);
  const rows = [
    ["Rings threaded", `${s.ringsHit} / 12`],
    ["Best centre bonus", `+${s.bestCentre}`],
    ["Time left", `${Math.round(s.timeLeft)} s`],
    ["Fuel left", `${Math.ceil(s.fuel)} / 100`],
    ["Hull", `${Math.ceil(s.hull)} / 100`],
  ];
  if (landed && s.touchdown) {
    rows.push(["Touchdown", `${s.touchdown.speedKt} kt · sink ${s.touchdown.sinkMs.toFixed(1)} m/s · ${s.touchdown.centreOff} m off centre`]);
  }
  rows.forEach(([label, value], i) => {
    const y = 268 + i * 30;
    ctx.textAlign = "left";
    ctx.fillStyle = "#9fb4d8";
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(label, VIEW_W / 2 - 238, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(value, VIEW_W / 2 + 238, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 32px ${FONT}`;
  ctx.fillText(`SCORE ${s.score.toLocaleString("en-US")}`, VIEW_W / 2, 268 + rows.length * 30 + 12);
  ctx.fillStyle = PALETTE.planeBody;
  roundRect(ctx, VIEW_W / 2 - 165, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 25px ${FONT}`;
  ctx.fillText("↻  FLY AGAIN (R)", VIEW_W / 2, RESTART_BUTTON.y + 37);
  ctx.restore();
}
