// Gerai Siswa's sounds, synthesised like the other games' (no files to download): a soft clack for
// each thing put on the tray, a sizzle while the ayam fries and a pour for the teh tarik, a ding
// when a batch is ready, a till chime for each order served (higher for each in a row), a buzz for
// the wrong order, a grumble when someone walks off, and the bell at 10:30.
let ctx = null;
let muted = false;
let noise = null;
let streak = 0;

export const setMuted = (m) => { muted = m; };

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
  g.gain.exponentialRampToValueAtTime(gain, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + length + 0.02);
}

/** Filtered noise: `type` 'bandpass' or 'highpass', at `freq`, swelling and fading over `length`. */
function hiss(gain, length, freq, delay = 0, type = 'bandpass') {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + Math.min(0.08, length * 0.3));
  g.gain.linearRampToValueAtTime(gain * 0.7, now + length * 0.8);
  g.gain.linearRampToValueAtTime(0.0001, now + length);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(now, Math.random() * 0.5);
  src.stop(now + length + 0.02);
}

/** A bell: a sine with a quieter, inharmonic overtone, ringing out. */
function bell(freq, gain, length, delay = 0) {
  tone('sine', [[0, freq]], gain, length, delay);
  tone('sine', [[0, freq * 2.76]], gain * 0.25, length * 0.5, delay);
}

/**
 * add · remove · full · fry · pour · ready · serve · wrong · angry · bin · arrive · go · rest ·
 * bell · cheer · over. `fry` and `pour` take the batch's length in seconds.
 */
export function play(name, seconds = 1) {
  if (muted || !ctx || ctx.state !== 'running') return;
  if (name === 'add') {
    tone('triangle', [[0, 660], [0.04, 880, 'ramp']], 0.05, 0.07);
    hiss(0.03, 0.05, 2400);
  }
  if (name === 'remove') tone('triangle', [[0, 700], [0.06, 470, 'ramp']], 0.04, 0.08);
  if (name === 'full') {
    tone('square', [[0, 260]], 0.03, 0.08);
    tone('square', [[0, 260]], 0.03, 0.08, 0.11);
  }
  if (name === 'fry') hiss(0.035, seconds, 5200, 0, 'highpass');
  if (name === 'pour') hiss(0.04, seconds, 1100);
  if (name === 'ready') bell(1568, 0.06, 0.4);
  if (name === 'serve') {
    // The till: two bright notes, a step higher for each order in a row.
    const step = Math.min(streak, 10);
    const f = 988 * 2 ** (step / 12);
    tone('triangle', [[0, f]], 0.06, 0.1);
    bell(f * 1.5, 0.05, 0.35, 0.07);
  }
  if (name === 'wrong') {
    tone('sawtooth', [[0, 200]], 0.035, 0.12);
    tone('sawtooth', [[0, 160]], 0.035, 0.16, 0.12);
  }
  if (name === 'angry') {
    tone('sawtooth', [[0, 180], [0.3, 110, 'ramp']], 0.05, 0.35);
    tone('sawtooth', [[0, 150], [0.3, 95, 'ramp']], 0.04, 0.35, 0.05);
  }
  if (name === 'bin') {
    tone('sine', [[0, 140], [0.12, 60, 'ramp']], 0.09, 0.16);
    hiss(0.04, 0.12, 700);
  }
  if (name === 'arrive') tone('sine', [[0, 1320], [0.08, 1180, 'ramp']], 0.02, 0.12);
  if (name === 'go') [784, 1047].forEach((f, i) => bell(f, 0.07, 0.4, i * 0.1));
  if (name === 'rest') {
    tone('triangle', [[0, 520]], 0.08, 0.1);
    tone('triangle', [[0, 390]], 0.08, 0.14, 0.09);
  }
  if (name === 'bell') {
    // 10:30, back to class: a quick ring.
    for (let i = 0; i < 10; i++) tone('square', [[0, i % 2 ? 1500 : 1700]], 0.025, 0.06, i * 0.06);
  }
  if (name === 'cheer') [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', [[0, f]], 0.06, i === 3 ? 0.32 : 0.12, i * 0.09));
  if (name === 'over') [523, 440, 349, 262].forEach((f, i) => tone('triangle', [[0, f]], 0.07, i === 3 ? 0.5 : 0.18, i * 0.16));
}

/** The till chime climbs with the streak (rules.js g.streak); set it before playing 'serve'. */
export const setStreak = (n) => { streak = n; };
