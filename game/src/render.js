// Chase-camera renderer: dawn sky, flat-shaded Ember Coast terrain mesh,
// sea, river, pine forest, harbour town, lighthouse, the 12 glowing rings,
// Runway 18 with edge lights, and the orange prop plane in frame.

import { LIGHTHOUSE, PALETTE, RINGS, RUNWAY, SORTIE, VIEW_H, VIEW_W } from "./config.js";
import { forwardVector } from "./flight.js";
import { cloudsNear, groundColor, mixColor, terrainHeight, townBuildings, treesNear } from "./world.js";

const DEG = Math.PI / 180;
const TOWN = townBuildings();

export function createCamera(s, cockpit) {
  const f = forwardVector(s);
  const back = cockpit ? 2 : 50;
  const up = cockpit ? 3.2 : 11;
  const cam = {
    x: s.x - f.x * back, y: s.y - f.y * back + up, z: s.z - f.z * back,
  };
  const target = { x: s.x + f.x * 90, y: s.y + f.y * 90 - (cockpit ? 1 : 7), z: s.z + f.z * 90 };
  let fx = target.x - cam.x, fy = target.y - cam.y, fz = target.z - cam.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // right = up x forward, trueUp = forward x right
  let rx = fz, ry = 0, rz = -fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; rz /= rl;
  const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
  return {
    ...cam, fx, fy, fz, rx, ry, rz, ux, uy, uz,
    focal: VIEW_H * 1.08, roll: s.roll * (cockpit ? 0.82 : 0.38),
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
  if (cz < 3) return null;
  let cx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
  let cy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
  const cos = Math.cos(cam.roll), sin = Math.sin(cam.roll);
  const px = cx * cos - cy * sin, py = cx * sin + cy * cos;
  return {
    x: VIEW_W / 2 + (px / cz) * cam.focal,
    y: VIEW_H / 2 - (py / cz) * cam.focal,
    dist: cz,
    scale: cam.focal / cz,
  };
}

export function drawScene(ctx, s, cockpit, now) {
  const cam = createCamera(s, cockpit);
  drawSky(ctx, cam, s);
  drawTerrain(ctx, cam, s);
  drawRunway(ctx, cam, now);
  drawTown(ctx, cam, s);
  drawLighthouse(ctx, cam, now);
  drawTrees(ctx, cam, s);
  drawRings(ctx, cam, s, now);
  drawClouds(ctx, cam, s);
  drawPlaneShadow(ctx, cam, s);
  if (!cockpit) drawAircraft(ctx, s, now);
  else drawCockpitNose(ctx, s);
  return cam;
}

function drawSky(ctx, cam, s) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.34, PALETTE.skyMid);
  grad.addColorStop(0.55, PALETTE.skyLow);
  grad.addColorStop(0.68, PALETTE.horizon);
  grad.addColorStop(1, "#6d7a5e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Dawn sun low in the east-north-east, with a wide peach glow.
  const az = 68 * DEG, el = 8 * DEG;
  const sun = project(cam,
    cam.x + Math.sin(az) * Math.cos(el) * 6000,
    cam.y + Math.sin(el) * 6000,
    cam.z + Math.cos(az) * Math.cos(el) * 6000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 360);
    glow.addColorStop(0, "rgba(255,224,150,0.95)");
    glow.addColorStop(0.18, "rgba(255,183,102,0.55)");
    glow.addColorStop(1, "rgba(255,160,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 380, sun.y - 380, 760, 760);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2); ctx.fill();
  }
  // Fading stars up top.
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 173 + Math.round(s.heading * 90)) % VIEW_W + VIEW_W) % VIEW_W;
    const sy = (i * 97) % 190;
    ctx.fillRect(sx, sy, 2, 2);
  }
}

const ROWS = [-190, -70, 15, 110, 230, 380, 560, 780, 1040, 1360, 1740, 2200, 2740, 3380, 4140, 5040, 6100, 7200];
const COLS = [];
for (let c = -3000; c <= 3000; c += 150) COLS.push(c);

function drawTerrain(ctx, cam, s) {
  const fh = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const rh = { x: Math.cos(s.heading), z: -Math.sin(s.heading) };
  // Sample the mesh once, then paint far rows first.
  const grid = ROWS.map((row) => COLS.map((col) => {
    const spread = col * (1 + Math.max(0, row) / 5200);
    const x = s.x + rh.x * spread + fh.x * row;
    const z = s.z + rh.z * spread + fh.z * row;
    const h = terrainHeight(x, z);
    return { x, z, h, p: project(cam, x, Math.max(h, 0), z) };
  }));
  for (let r = ROWS.length - 2; r >= 0; r--) {
    for (let c = 0; c < COLS.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const cx = (a.x + d.x) / 2, cz = (a.z + d.z) / 2;
      const ch = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(a.h - d.h) / 260;
      let color = groundColor(cx, cz, ch, slope);
      const fog = Math.min(0.78, Math.max(0, (ROWS[r] - 900) / 6200));
      if (fog > 0) color = mixColor(color.startsWith("#") ? color : "#7d8a6a", PALETTE.horizon, fog);
      // rgb() colours from groundColor fog-blend by alpha overlay instead.
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      if (fog > 0.02 && color.startsWith("rgb")) {
        ctx.fillStyle = `rgba(247,196,137,${(fog * 0.72).toFixed(3)})`;
        ctx.fill();
      }
    }
  }
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fill();
  return true;
}

function drawRunway(ctx, cam, now) {
  const { cx, cz, halfWidth: hw, halfLength: hl } = RUNWAY;
  const y = 8;
  // Asphalt in 80 m segments, so the strip still draws when its far
  // threshold is behind the chase camera during the touchdown roll.
  let drewStrip = false;
  for (let z = cz + hl; z > cz - hl; z -= 80) {
    const seg = [
      project(cam, cx - hw, y, z), project(cam, cx + hw, y, z),
      project(cam, cx + hw, y, z - 80), project(cam, cx - hw, y, z - 80),
    ];
    if (poly(ctx, seg, "#2c3140")) drewStrip = true;
  }
  if (!drewStrip) return;
  // Threshold piano keys at the north end (Runway 18 approach end).
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = cx + i * 11;
    poly(ctx, [
      project(cam, x - 3.4, y + 0.4, cz + hl - 6), project(cam, x + 3.4, y + 0.4, cz + hl - 6),
      project(cam, x + 3.4, y + 0.4, cz + hl - 62), project(cam, x - 3.4, y + 0.4, cz + hl - 62),
    ], "#f4ead8");
  }
  // Centreline dashes.
  for (let z = cz + hl - 110; z > cz - hl + 60; z -= 95) {
    poly(ctx, [
      project(cam, cx - 2.2, y + 0.4, z), project(cam, cx + 2.2, y + 0.4, z),
      project(cam, cx + 2.2, y + 0.4, z - 46), project(cam, cx - 2.2, y + 0.4, z - 46),
    ], "rgba(244,234,216,0.9)");
  }
  // Edge lights, lit for the dawn arrival.
  const blink = 0.75 + 0.25 * Math.sin(now * 0.004);
  for (let z = cz + hl; z >= cz - hl; z -= 80) {
    for (const side of [-1, 1]) {
      const p = project(cam, cx + side * (hw + 7), y + 2, z);
      if (!p || p.dist > 4200) continue;
      ctx.fillStyle = `rgba(255,205,110,${blink})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 260 * p.scale * 0.02), 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI boxes beside the threshold: two white, two red when on glidepath.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, cx - hw - 26 - i * 13, y + 3, cz + hl - 130);
    if (!p || p.dist > 3600) continue;
    ctx.fillStyle = i < 2 ? "#ffffff" : "#ff4a3d";
    const r = Math.max(2, 420 * p.scale * 0.02);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  const num = project(cam, cx, y + 1, cz + hl - 105);
  if (num && num.dist > 220 && num.dist < 2600) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.fillStyle = "#f4ead8";
    ctx.font = `900 ${Math.min(58, Math.max(10, 2600 * num.scale * 0.02))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("18", 0, 0);
    ctx.restore();
  }
}

function drawTown(ctx, cam, s) {
  if (Math.hypot(s.x - RUNWAY.cx, s.z - RUNWAY.cz) > 5200) return;
  const sorted = [...TOWN].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const b of sorted) {
    const hw = b.w / 2, hd = b.d / 2;
    const base = Math.max(b.h, 4), top = base + b.tall;
    const roof = mixColor("#9c4a38", "#c96f4a", b.tone);
    const wall = mixColor("#e8dcc4", "#c9b18c", b.tone);
    // South wall and roof read best from the circuit.
    poly(ctx, [
      project(cam, b.x - hw, base, b.z - hd), project(cam, b.x + hw, base, b.z - hd),
      project(cam, b.x + hw, top, b.z - hd), project(cam, b.x - hw, top, b.z - hd),
    ], wall);
    poly(ctx, [
      project(cam, b.x - hw - 3, top, b.z - hd - 3), project(cam, b.x + hw + 3, top, b.z - hd - 3),
      project(cam, b.x + hw + 3, top + 7, b.z), project(cam, b.x - hw - 3, top + 7, b.z),
    ], roof);
    poly(ctx, [
      project(cam, b.x - hw - 3, top + 7, b.z), project(cam, b.x + hw + 3, top + 7, b.z),
      project(cam, b.x + hw + 3, top, b.z + hd + 3), project(cam, b.x - hw - 3, top, b.z + hd + 3),
    ], mixColor(roof, "#5e3428", 0.35));
    const win = project(cam, b.x, base + b.tall * 0.55, b.z - hd - 1);
    if (win && win.dist < 2400) {
      ctx.fillStyle = "rgba(255,205,110,0.95)";
      const r = Math.max(1.4, 200 * win.scale * 0.02);
      ctx.fillRect(win.x - r, win.y - r, r * 2, r * 2);
    }
  }
}

function drawLighthouse(ctx, cam, now) {
  const { x, z } = LIGHTHOUSE;
  const base = Math.max(terrainHeight(x, z), 6);
  const height = 74;
  const bottomL = project(cam, x - 11, base, z), bottomR = project(cam, x + 11, base, z);
  const topL = project(cam, x - 6, base + height, z), topR = project(cam, x + 6, base + height, z);
  if (!bottomL || !bottomR || !topL || !topR || bottomL.dist > 6500) return;
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    poly(ctx, [
      { x: bottomL.x + (topL.x - bottomL.x) * t0, y: bottomL.y + (topL.y - bottomL.y) * t0 },
      { x: bottomR.x + (topR.x - bottomR.x) * t0, y: bottomR.y + (topR.y - bottomR.y) * t0 },
      { x: bottomR.x + (topR.x - bottomR.x) * t1, y: bottomR.y + (topR.y - bottomR.y) * t1 },
      { x: bottomL.x + (topL.x - bottomL.x) * t1, y: bottomL.y + (topL.y - bottomL.y) * t1 },
    ], i % 2 ? "#f4ead8" : "#c93b30");
  }
  const lamp = project(cam, x, base + height + 7, z);
  if (lamp) {
    const beamAngle = now * 0.00045;
    const beamEnd = project(cam, x + Math.sin(beamAngle) * 620, base + height - 26, z + Math.cos(beamAngle) * 620);
    if (beamEnd) {
      ctx.fillStyle = "rgba(255,226,150,0.16)";
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(beamEnd.x, beamEnd.y - 26);
      ctx.lineTo(beamEnd.x, beamEnd.y + 26);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(3, 900 * lamp.scale * 0.02), 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrees(ctx, cam, s) {
  const trees = treesNear(s.x, s.z, 1500)
    .map((t) => ({ ...t, p: project(cam, t.x, t.h, t.z) }))
    .filter((t) => t.p && t.p.dist < 1900)
    .sort((a, b) => b.p.dist - a.p.dist)
    .slice(0, 240);
  for (const t of trees) {
    const hPx = t.size * t.p.scale;
    if (hPx < 3) continue;
    ctx.fillStyle = "#5e4630";
    ctx.fillRect(t.p.x - hPx * 0.04, t.p.y - hPx * 0.22, hPx * 0.08, hPx * 0.22);
    ctx.fillStyle = "#27512f";
    ctx.beginPath();
    ctx.moveTo(t.p.x, t.p.y - hPx);
    ctx.lineTo(t.p.x - hPx * 0.34, t.p.y - hPx * 0.18);
    ctx.lineTo(t.p.x + hPx * 0.34, t.p.y - hPx * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#356b3d";
    ctx.beginPath();
    ctx.moveTo(t.p.x, t.p.y - hPx * 1.12);
    ctx.lineTo(t.p.x - hPx * 0.24, t.p.y - hPx * 0.5);
    ctx.lineTo(t.p.x + hPx * 0.24, t.p.y - hPx * 0.5);
    ctx.closePath(); ctx.fill();
  }
}

function ringBasis(index) {
  const here = RINGS[index];
  const prev = index === 0 ? { x: -620, z: -2950 } : RINGS[index - 1];
  const next = index + 1 < RINGS.length ? RINGS[index + 1] : { x: RUNWAY.cx, z: RUNWAY.cz + 400 };
  let nx = (here.x - prev.x) + (next.x - here.x);
  let nz = (here.z - prev.z) + (next.z - here.z);
  const len = Math.hypot(nx, nz) || 1;
  nx /= len; nz /= len;
  return { nx, nz, rx: nz, rz: -nx };
}

function drawRings(ctx, cam, s, now) {
  const order = RINGS.map((_, i) => i)
    .sort((a, b) => Math.hypot(RINGS[b].x - cam.x, RINGS[b].z - cam.z)
      - Math.hypot(RINGS[a].x - cam.x, RINGS[a].z - cam.z));
  for (const i of order) {
    const ring = RINGS[i];
    const isNext = i === s.ringIndex;
    const passed = i < s.ringIndex;
    const { rx, rz } = ringBasis(i);
    const pulse = isNext ? 1 + 0.045 * Math.sin(now * 0.006) : 1;
    const radius = SORTIE.ringRadius * pulse;
    const points = [];
    for (let k = 0; k <= 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      const px = ring.x + rx * Math.cos(a) * radius;
      const pz = ring.z + rz * Math.cos(a) * radius;
      const py = ring.alt + Math.sin(a) * radius;
      points.push(project(cam, px, py, pz));
    }
    if (points.some((p) => !p)) continue;
    const centre = project(cam, ring.x, ring.alt, ring.z);
    if (!centre || centre.dist > 7000) continue;
    const width = Math.max(2, Math.min(17, 1500 * centre.scale * 0.02));
    ctx.save();
    ctx.lineJoin = "round";
    if (isNext) {
      ctx.shadowColor = PALETTE.ring;
      ctx.shadowBlur = 26;
      ctx.strokeStyle = PALETTE.ringHot;
      ctx.lineWidth = width + 5;
      traceRing(ctx, points);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = PALETTE.ring;
      ctx.lineWidth = width;
      traceRing(ctx, points);
      // Corner brackets + number so the target reads at thumbnail size.
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 30px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), centre.x, centre.y - radius * centre.scale - 16);
      ctx.fillStyle = PALETTE.ringHot;
      ctx.beginPath();
      ctx.moveTo(centre.x, centre.y + radius * centre.scale + 30);
      ctx.lineTo(centre.x - 15, centre.y + radius * centre.scale + 6);
      ctx.lineTo(centre.x + 15, centre.y + radius * centre.scale + 6);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = passed ? "rgba(123,241,192,0.35)" : "rgba(255,176,46,0.42)";
      ctx.lineWidth = Math.max(1.6, width * 0.55);
      traceRing(ctx, points);
    }
    ctx.restore();
  }
}

function traceRing(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
}

function drawClouds(ctx, cam, s) {
  const clouds = cloudsNear(s.x, s.z)
    .map((c) => ({ ...c, p: project(cam, c.x, c.y, c.z) }))
    .filter((c) => c.p && c.p.dist > 500 && c.p.dist < 7500)
    .sort((a, b) => b.p.dist - a.p.dist);
  for (const c of clouds) {
    const w = c.r * c.p.scale;
    if (w < 18) continue;
    ctx.fillStyle = "rgba(255,226,210,0.26)";
    for (const [ox, oy, r] of [[-0.42, 0.08, 0.52], [0, -0.1, 0.72], [0.44, 0.06, 0.55], [0.1, 0.16, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(c.p.x + ox * w, c.p.y + oy * w * 0.36, r * w * 0.62, r * w * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlaneShadow(ctx, cam, s) {
  const ground = Math.max(terrainHeight(s.x, s.z), 0);
  const p = project(cam, s.x, ground + 1.5, s.z);
  if (!p || p.dist > 2600) return;
  const alt = s.y - ground;
  const alpha = Math.max(0, 0.34 - alt / 1600);
  if (alpha <= 0.01) return;
  ctx.fillStyle = `rgba(10,16,30,${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, Math.max(8, 340 * p.scale * 0.02), Math.max(3, 90 * p.scale * 0.02), 0, 0, Math.PI * 2);
  ctx.fill();
}

// The aircraft, chase view from behind and above: cream wings with orange
// tips, teal-trimmed fuselage, bubble canopy, spinning prop disc.
export function drawAircraft(ctx, s, now) {
  const cx = VIEW_W / 2;
  const cy = VIEW_H * 0.585 + Math.sin(now * 0.0021) * 3 - s.pitch * 46;
  const shakeX = s.shake > 0 ? (Math.sin(now * 0.09) * 4 * s.shake) : 0;
  ctx.save();
  ctx.translate(cx + shakeX, cy);
  ctx.rotate(s.roll * 0.96);
  const wing = 238; // half-span in pixels: the plane owns the frame

  // Wingtip vapour in a hard bank.
  if (Math.abs(s.roll) > 0.45 && s.mode === "fly") {
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * wing, 6);
      ctx.quadraticCurveTo(side * (wing + 46), 34, side * (wing + 96), 88);
      ctx.stroke();
    }
  }

  // Main wing, slightly swept, with aileron lines and orange tips.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(side * 26, -16);
    ctx.lineTo(side * wing, 10);
    ctx.lineTo(side * wing, 34);
    ctx.lineTo(side * 30, 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(side * (wing - 52), 3);
    ctx.lineTo(side * wing, 10);
    ctx.lineTo(side * wing, 34);
    ctx.lineTo(side * (wing - 52), 28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(23,63,79,0.5)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(side * 96, 2); ctx.lineTo(side * 96, 29);
    ctx.moveTo(side * 158, 8); ctx.lineTo(side * 158, 31);
    ctx.stroke();
    // Navigation lights: red left, green right.
    ctx.fillStyle = side < 0 ? "#ff4a3d" : "#37e08b";
    ctx.beginPath(); ctx.arc(side * (wing - 6), 22, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Tailplane and fin, toward the camera.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(side * 14, 92);
    ctx.lineTo(side * 96, 108);
    ctx.lineTo(side * 96, 126);
    ctx.lineTo(side * 16, 118);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(side * 70, 103);
    ctx.lineTo(side * 96, 108);
    ctx.lineTo(side * 96, 126);
    ctx.lineTo(side * 70, 121);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.moveTo(-7, 66); ctx.lineTo(7, 66); ctx.lineTo(10, 132); ctx.lineTo(-10, 132);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-10, 112, 20, 9);

  // Fuselage: nose away at top, tail toward the camera at bottom.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#b84a14");
  body.addColorStop(0.42, PALETTE.planeBody);
  body.addColorStop(0.62, "#ff8a3d");
  body.addColorStop(1, "#a63f10");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(30, -118, 38, -70, 34, -18);
  ctx.bezierCurveTo(30, 44, 22, 96, 13, 134);
  ctx.lineTo(-13, 134);
  ctx.bezierCurveTo(-22, 96, -30, 44, -34, -18);
  ctx.bezierCurveTo(-38, -70, -30, -118, 0, -128);
  ctx.closePath(); ctx.fill();
  // Teal cheatline along the spine.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.moveTo(-9, -96); ctx.lineTo(9, -96); ctx.lineTo(6, 128); ctx.lineTo(-6, 128);
  ctx.closePath(); ctx.fill();

  // Bubble canopy with dawn glint.
  const canopy = ctx.createLinearGradient(-20, -70, 22, -10);
  canopy.addColorStop(0, "#bfe6f2");
  canopy.addColorStop(0.5, "#3d7d99");
  canopy.addColorStop(1, "#173f4f");
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -38, 21, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(-8, -56, 6, 16, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Propeller disc at the nose, blades spinning with throttle.
  ctx.save();
  ctx.translate(0, -128);
  ctx.fillStyle = "rgba(240,240,240,0.16)";
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(30,30,36,0.72)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = s.propAngle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 82, Math.sin(a) * 15);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Gear legs when the wheels are down.
  if (s.gear) {
    ctx.strokeStyle = "#22262e";
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 30, 26); ctx.lineTo(side * 44, 58);
      ctx.stroke();
      ctx.fillStyle = "#14171d";
      ctx.beginPath(); ctx.ellipse(side * 46, 64, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCockpitNose(ctx, s) {
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H * 0.82);
  ctx.rotate(s.roll * 0.15);
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(-120, 90); ctx.quadraticCurveTo(0, -70, 120, 90);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(240,240,240,0.15)";
  ctx.beginPath(); ctx.ellipse(0, -34, 190, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
