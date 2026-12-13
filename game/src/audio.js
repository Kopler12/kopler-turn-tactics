// Procedural WebAudio sound: no files, just little synthesized cues.
// Created lazily on the first click so browsers allow it; M mutes.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.07); },
  step() { tone(180, 0.05, "triangle", 0.04, 120); },
  sword() { tone(1400, 0.16, "sawtooth", 0.06, 300); tone(220, 0.12, "square", 0.05, 90, 0.03); },
  arrow() { tone(900, 0.18, "sine", 0.07, 2400); },
  fire() { tone(160, 0.35, "sawtooth", 0.09, 60); tone(520, 0.25, "triangle", 0.06, 180, 0.04); },
  heal() { tone(523, 0.18, "sine", 0.08); tone(784, 0.24, "sine", 0.08, null, 0.1); },
  miss() { tone(500, 0.14, "sine", 0.06, 900); },
  crit() { tone(1200, 0.2, "square", 0.09, 500); tone(1800, 0.18, "triangle", 0.08, null, 0.05); },
  fell() { tone(320, 0.4, "triangle", 0.1, 70); },
  turn() { tone(392, 0.14, "triangle", 0.08); tone(587, 0.2, "triangle", 0.08, null, 0.12); },
  enemyTurn() { tone(196, 0.22, "sawtooth", 0.06); tone(147, 0.3, "sawtooth", 0.06, null, 0.14); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, "triangle", 0.1, null, i * 0.15)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.1, null, i * 0.17)); },
};
export function weaponSound(unit) {
  if (unit.classKey === "archer" || unit.classKey === "bowman") sfx.arrow();
  else if (unit.classKey === "mage" || unit.classKey === "hexer") sfx.fire();
  else sfx.sword();
}
