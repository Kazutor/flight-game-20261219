// Ember Coast terrain: a heightfield with a western sea, a curving beach,
// a river running down from the eastern snow peaks, pine hills between,
// and flat ground flattened for the harbour town and Runway 18.

import { RUNWAY, TOWN, LIGHTHOUSE, PALETTE } from "./config.js";

function hash2(ix, iz) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Smooth value noise, 0..1, deterministic for every seed of the world.
export function noise2(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function coastX(z) {
  return -620 + 340 * Math.sin(z * 0.00042) + 180 * Math.sin(z * 0.00125 + 1.7);
}

export function riverX(z) {
  return 520 + 430 * Math.sin(z * 0.00058 + 1.15);
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Height in metres. Sea level is 0; the peaks east reach about 430.
export function terrainHeight(x, z) {
  const coast = coastX(z);
  const inland = x - coast;
  if (inland < -40) return -26 + inland * 0.012; // seabed, under the water
  let h = Math.min(inland * 0.055, 74);                       // beach shelf
  h += 68 * noise2(x, z, 900) * smoothstep(120, 900, inland);  // rolling hills
  h += 46 * noise2(x + 5000, z, 380) * smoothstep(300, 1400, inland);
  const peak = smoothstep(1250, 2350, x);                      // eastern range
  h += peak * (210 + 230 * Math.pow(noise2(x, z, 640), 1.4));
  h += peak * 60 * noise2(x, z + 9000, 210);
  // Carve the river valley down toward the sea.
  const riverDist = Math.abs(x - riverX(z));
  const valley = smoothstep(190, 30, riverDist) * smoothstep(-2600, -400, z);
  h = h * (1 - valley * 0.92) + 3 * valley;
  // Flatten the airfield, the harbour town and the lighthouse point.
  h = flatten(h, x, z, RUNWAY.cx, RUNWAY.cz, 330, 620, 7);
  h = flatten(h, x, z, TOWN.x, TOWN.z, 420, 420, 9);
  h = flatten(h, x, z, LIGHTHOUSE.x, LIGHTHOUSE.z, 200, 200, 12);
  if (inland < 30) h = Math.min(h, 2 + inland * 0.16);         // wet sand lip
  return h;
}

function flatten(h, x, z, cx, cz, rx, rz, target) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  const d = Math.sqrt(dx * dx + dz * dz);
  const t = smoothstep(1.25, 0.55, d);
  return h * (1 - t) + target * t;
}

export function isWater(x, z, h) {
  if (h <= 0.6) return true;
  return Math.abs(x - riverX(z)) < 46 && h < 26;
}

const RGB = {};
function rgb(hex) {
  if (!RGB[hex]) {
    RGB[hex] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }
  return RGB[hex];
}

export function mixColor(a, b, t) {
  const ca = rgb(a), cb = rgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

// Flat-shaded ground colour for one terrain quad, dawn-lit.
export function groundColor(x, z, h, slope) {
  const inland = x - coastX(z);
  if (isWater(x, z, h)) {
    const sparkle = noise2(x, z, 420);
    const base = inland < -700 ? PALETTE.seaDeep : PALETTE.seaShallow;
    return mixColor(base, PALETTE.skyLow, 0.08 + sparkle * 0.10);
  }
  if (h < 9 && inland < 130) return mixColor(PALETTE.sand, PALETTE.grassDry, noise2(x, z, 260) * 0.35);
  if (h > 315) return mixColor(PALETTE.snow, PALETTE.skyLow, 0.16);
  if (h > 205 || slope > 0.62) return mixColor(PALETTE.rock, PALETTE.snow, smoothstep(205, 330, h) * 0.55);
  const forest = noise2(x + 20000, z, 520);
  if (forest > 0.56 && h > 26) return mixColor(PALETTE.forest, PALETTE.grass, noise2(x, z, 150) * 0.4);
  const dry = noise2(x, z + 30000, 950);
  return mixColor(PALETTE.grass, PALETTE.grassDry, dry * 0.55);
}

// Deterministic pine trees on forested slopes near the aircraft.
export function treesNear(px, pz, radius) {
  const trees = [];
  const step = 95;
  const x0 = Math.floor((px - radius) / step), x1 = Math.floor((px + radius) / step);
  const z0 = Math.floor((pz - radius) / step), z1 = Math.floor((pz + radius) / step);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iz = z0; iz <= z1; iz++) {
      const jx = (hash2(ix, iz) - 0.5) * 60, jz = (hash2(iz, ix + 40) - 0.5) * 60;
      const x = ix * step + jx, z = iz * step + jz;
      const h = terrainHeight(x, z);
      if (h < 24 || h > 215) continue;
      if (noise2(x + 20000, z, 520) < 0.58) continue;
      if (Math.abs(x - riverX(z)) < 70) continue;
      trees.push({ x, z, h, size: 13 + hash2(ix + 9, iz) * 12 });
    }
  }
  return trees;
}

// Harbour town: a fixed cluster of dawn-lit houses with pitched roofs.
export function townBuildings() {
  const out = [];
  for (let i = 0; i < 42; i++) {
    const a = hash2(i, 77) * Math.PI * 2;
    const r = 60 + hash2(i, 78) * 300;
    const x = TOWN.x + Math.cos(a) * r;
    const z = TOWN.z + Math.sin(a) * r * 0.8;
    if (Math.abs(x - RUNWAY.cx) < 150) continue;
    out.push({
      x, z, h: terrainHeight(x, z),
      w: 26 + hash2(i, 79) * 30, d: 24 + hash2(i, 80) * 26,
      tall: 14 + hash2(i, 81) * 26,
      tone: hash2(i, 82),
    });
  }
  return out;
}

// Dawn clouds drifting over the coast, wrapped around the aircraft.
export function cloudsNear(px, pz) {
  const clouds = [];
  for (let i = 0; i < 30; i++) {
    const gx = Math.floor(px / 2600) + (i % 6) - 2;
    const gz = Math.floor(pz / 2600) + Math.floor(i / 6) - 2;
    clouds.push({
      x: gx * 2600 + hash2(gx, gz) * 1900,
      z: gz * 2600 + hash2(gz, gx + 3) * 1900,
      y: 620 + hash2(gx + 8, gz) * 260,
      r: 240 + hash2(gx, gz + 5) * 340,
    });
  }
  return clouds;
}
