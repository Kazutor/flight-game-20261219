// Keyboard and mouse flight controls. Arrows / WASD pitch and bank,
// Shift / Ctrl work the throttle lever, the mouse works as a stick
// (offset from screen centre), Space is the air brake.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false, lastMove: -9999 };

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === "r") onAction("restart");
      else if (k === "p" || k === "escape") onAction("pause");
      else if (k === "m") onAction("mute");
      else if (k === "f") onAction("flaps");
      else if (k === "g") onAction("gear");
      else if (k === "c") onAction("camera");
      else if (k === "enter") onAction("confirm");
    }
    keys.add(k);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / rect.width;
    mouse.y = (e.clientY - rect.top) / rect.height;
    mouse.active = true;
    mouse.lastMove = performance.now();
  });
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    onAction("click", (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  });
  canvas.addEventListener("pointerleave", () => { mouse.active = false; });

  function read(nowMs) {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has("arrowup") || keys.has("w")) pitch += 1;
    if (keys.has("arrowdown") || keys.has("s")) pitch -= 1;
    if (keys.has("arrowright") || keys.has("d")) roll += 1;
    if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
    if (keys.has("shift")) throttleDelta += 0.55;
    if (keys.has("control")) throttleDelta -= 0.55;
    if (keys.has("=") || keys.has("+")) throttleDelta += 0.55;
    if (keys.has("-") || keys.has("_")) throttleDelta -= 0.55;
    // Mouse stick only when the keys are quiet and the mouse moved lately,
    // so the two never fight over the aircraft.
    const mouseFresh = mouse.active && nowMs - mouse.lastMove < 4000;
    if (pitch === 0 && roll === 0 && mouseFresh) {
      roll = clamp((mouse.x - 0.5) * 2.4, -1, 1);
      pitch = clamp((0.5 - mouse.y) * 2.2, -1, 1);
      if (Math.abs(roll) < 0.07) roll = 0;
      if (Math.abs(pitch) < 0.07) pitch = 0;
    }
    return { pitch, roll, throttleDelta, brake: keys.has(" ") };
  }

  return { read, keys };
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
