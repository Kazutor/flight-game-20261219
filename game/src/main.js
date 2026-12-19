// Ember Coast Ring Run — main loop. Canvas scaled to the window at a
// 1280x720 logical size, fixed-step flight physics, chase/cockpit camera,
// synth engine sound, and deterministic ?shot= states for screenshots.

import { VIEW_H, VIEW_W } from "./config.js";
import { newSortie, stepFlight } from "./flight.js";
import { drawEndCard, drawHud, drawStartCard, RESTART_BUTTON, START_BUTTON } from "./hud.js";
import { createInput } from "./input.js";
import { drawScene } from "./render.js";
import { applyShot } from "./shots.js";
import {
  crashSting, engineSound, ensureAudio, isMuted, landingFanfare,
  missBuzz, ringChime, scrapeThud, setMuted, stallWarble,
} from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 18);
const shot = params.get("shot");

let sortie = newSortie(seed);
let cockpit = false;
let lastRings = 0;
let lastHull = 100;
let lastMode = sortie.mode;
let lastStallBeep = 0;

if (shot) {
  applyShot(sortie, shot);
  lastRings = sortie.ringsHit;
  lastHull = sortie.hull;
  lastMode = sortie.mode;
} else {
  // The start card floats over the live dawn approach to Ring 1.
  applyShot(sortie, "start");
  sortie.mode = "start";
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

function restart() {
  sortie = newSortie(seed);
  sortie.mode = "fly";
  lastRings = 0;
  lastHull = 100;
  lastMode = "fly";
  ensureAudio();
  announce("Sortie started. Thread ring 1, Harbour Gate.");
}

function announce(text) {
  if (status) status.textContent = text;
}

function onAction(action, fx, fy) {
  ensureAudio();
  if (action === "restart") restart();
  else if (action === "confirm") {
    if (sortie.mode !== "fly") restart();
  } else if (action === "pause") {
    if (sortie.mode === "fly") sortie.paused = !sortie.paused;
  } else if (action === "mute") {
    setMuted(!isMuted());
  } else if (action === "flaps") {
    if (sortie.mode === "fly") {
      sortie.flaps = !sortie.flaps;
      announce(sortie.flaps ? "Flaps down." : "Flaps up.");
    }
  } else if (action === "gear") {
    if (sortie.mode === "fly") {
      sortie.gear = !sortie.gear;
      announce(sortie.gear ? "Gear down." : "Gear up.");
    }
  } else if (action === "camera") {
    cockpit = !cockpit;
    announce(cockpit ? "Cockpit view." : "Chase view.");
  } else if (action === "click") {
    const px = fx * VIEW_W, py = fy * VIEW_H;
    const inRect = (r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    if (sortie.mode === "start" && inRect(START_BUTTON)) restart();
    else if (sortie.mode !== "fly" && sortie.mode !== "start" && inRect(RESTART_BUTTON)) restart();
    else if (sortie.mode === "start") restart();
  }
}

const input = createInput(canvas, onAction);

// Losing the window mid-sortie pauses the clock instead of flying blind.
window.addEventListener("blur", () => {
  if (sortie.mode === "fly" && !shot) sortie.paused = true;
});

function soundEvents(now) {
  if (sortie.ringsHit > lastRings) {
    ringChime(sortie.bestCentre);
    announce(sortie.message);
    lastRings = sortie.ringsHit;
  }
  if (sortie.hull < lastHull - 4) scrapeThud();
  lastHull = sortie.hull;
  if (sortie.mode !== lastMode) {
    if (sortie.mode === "landed") landingFanfare(sortie.grade);
    else if (sortie.mode === "crashed") crashSting();
    else if (sortie.mode === "timeout") missBuzz();
    announce(sortie.message);
    lastMode = sortie.mode;
  }
  if (sortie.mode === "fly" && sortie.warning.startsWith("STALL") && now - lastStallBeep > 900) {
    stallWarble();
    lastStallBeep = now;
  }
  engineSound(sortie.throttle, sortie.speedKt, sortie.mode === "fly" && !sortie.paused);
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (!shot && sortie.mode === "fly" && !sortie.paused) {
    accumulator += dt;
    const step = 1 / 120;
    const controls = input.read(now);
    while (accumulator >= step) {
      stepFlight(sortie, controls, step);
      accumulator -= step;
    }
    soundEvents(now);
  } else if (!shot && sortie.mode === "start") {
    sortie.propAngle += dt * 22;
  }

  // Letterbox the 1280x720 logical view into the window.
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  const ox = (canvas.width - VIEW_W * scale) / 2;
  const oy = (canvas.height - VIEW_H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#141b33";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();

  const cam = drawScene(ctx, sortie, cockpit, shot ? 4200 : now);
  drawHud(ctx, sortie, cam, shot ? 4200 : now, cockpit);
  if (sortie.mode === "start") drawStartCard(ctx, sortie);
  else if (sortie.mode !== "fly") drawEndCard(ctx, sortie);
  ctx.restore();
}

requestAnimationFrame(frame);
