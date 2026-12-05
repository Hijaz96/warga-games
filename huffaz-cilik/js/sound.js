// Huffaz Cilik's sounds, synthesised like the other games' (no files): soft and calm, as befits a
// Quran class. A light tap, a bell for a right answer, a gentle low note (never a buzzer) for a
// wrong one, a soft tick in the last seconds, and a rising chime at the end. No music.
let ctx = null;
let muted = false;
let quiet = false;

export const setMuted = (m) => { muted = m; };
/** While the qari recites, the game makes no sound of its own. */
export const setQuiet = (q) => { quiet = q; };

/** Creates or wakes the audio context; call from a tap or key press (browsers require one). */
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
}

function tone(wave, notes, gain, length, delay = 0) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = wave;
  for (const [t, f, how] of notes) {
    if (how === 'ramp') osc.frequency.exponentialRampToValueAtTime(f, now + t);
    else osc.frequency.setValueAtTime(f, now + t);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + length + 0.02);
}

/** A bell: a sine with a quieter, inharmonic overtone, ringing out. */
function bell(freq, gain, length, delay = 0) {
  tone('sine', [[0, freq]], gain, length, delay);
  tone('sine', [[0, freq * 2.76]], gain * 0.2, length * 0.5, delay);
}

/** tap · right · part · wrong · tick · timeout · go · cheer · end · mic */
export function play(name) {
  if (muted || quiet || !ctx || ctx.state !== 'running') return;
  if (name === 'tap') tone('triangle', [[0, 740], [0.05, 880, 'ramp']], 0.035, 0.07);
  if (name === 'right') [1047, 1319].forEach((f, i) => bell(f, 0.06, 0.45, i * 0.09));
  if (name === 'part') bell(988, 0.05, 0.4);
  if (name === 'wrong') {
    tone('sine', [[0, 330], [0.25, 262, 'ramp']], 0.07, 0.32);
    tone('sine', [[0, 247]], 0.04, 0.3, 0.12);
  }
  if (name === 'tick') tone('sine', [[0, 1200]], 0.025, 0.05);
  if (name === 'timeout') [523, 440].forEach((f, i) => tone('triangle', [[0, f]], 0.05, 0.25, i * 0.16));
  if (name === 'go') [784, 1047].forEach((f, i) => bell(f, 0.06, 0.4, i * 0.1));
  if (name === 'cheer') [784, 988, 1175, 1568].forEach((f, i) => bell(f, 0.055, i === 3 ? 0.7 : 0.3, i * 0.11));
  if (name === 'end') [659, 784, 988].forEach((f, i) => bell(f, 0.05, i === 2 ? 0.6 : 0.3, i * 0.12));
  if (name === 'mic') tone('sine', [[0, 660], [0.08, 990, 'ramp']], 0.05, 0.14);
}
