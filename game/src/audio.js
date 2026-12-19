// Synthesised sound, no files: a prop engine that follows the throttle,
// ring chimes, a scrape thud, stall warble and a landing fanfare.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

export function isMuted() { return muted; }

export function engineSound(throttle, speedKt, flying) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + speedKt * 0.12, t, 0.08);
  const level = muted || !flying ? 0 : 0.018 + throttle * 0.035;
  engineGain.gain.setTargetAtTime(level, t, 0.12);
}

function tone(freq, at, dur, type, level) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(level, ctx.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.02);
}

export function ringChime(centreBonus) {
  tone(880, 0, 0.22, "sine", 0.12);
  tone(1318, 0.09, 0.3, "sine", 0.12);
  if (centreBonus > 380) tone(1760, 0.18, 0.42, "sine", 0.13);
}

export function missBuzz() { tone(196, 0, 0.28, "square", 0.05); }

export function scrapeThud() {
  tone(72, 0, 0.4, "triangle", 0.22);
  tone(48, 0.05, 0.5, "sine", 0.2);
}

export function stallWarble() {
  tone(740, 0, 0.12, "square", 0.035);
  tone(587, 0.14, 0.12, "square", 0.035);
}

export function landingFanfare(grade) {
  const notes = grade === "S" || grade === "A" ? [523, 659, 784, 1046] : [523, 659, 784];
  notes.forEach((f, i) => tone(f, i * 0.14, 0.5, "triangle", 0.13));
}

export function crashSting() {
  tone(110, 0, 0.9, "sawtooth", 0.14);
  tone(55, 0.1, 1.1, "triangle", 0.18);
}
