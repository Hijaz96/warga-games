// Huffaz Cilik's sounds, synthesised like the other games' (no files): soft and calm, as befits a
// Quran class. A light tap, a bell for a right answer, a gentle low note (never a buzzer) for a
// wrong one, a soft tick in the last seconds, and a rising chime at the end. No music.
//
// Two more, as soft: the teacher's voice, a murmur of syllables while their words are typed out
// (as a comic's speech bubble "speaks"), and the class's surroundings (Suasana): a breeze through
// the surau's windows and a bird now and then, never music. Both stay away while the qari recites,
// and the surroundings while the oral test listens or the page is out of sight.
let ctx = null;
let muted = false;
let quiet = false;

export const setMuted = (m) => { muted = m; refreshAmbience(); };
/** While the qari recites, the game makes no sound of its own. */
export const setQuiet = (q) => { quiet = q; refreshAmbience(); };

/** Creates or wakes the audio context; call from a tap or key press (browsers require one). */
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume().then(refreshAmbience, () => {});
  refreshAmbience();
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

// ---------- the teacher's voice ----------

const VOICE = { ustaz: 175, ustazah: 300 }; // the base pitch of each teacher's murmur, Hz
let lastSyllable = 0;

/**
 * One syllable of the teacher's murmur (dialog.js calls it as their words are typed): a short,
 * soft, rounded note near their voice's pitch, a little higher or lower each time, falling at its
 * end like speech. At most one every 75 ms.
 */
export function voice(who = 'ustaz') {
  if (muted || quiet || !ctx || ctx.state !== 'running') return;
  const at = ctx.currentTime;
  if (at - lastSyllable < 0.075) return;
  lastSyllable = at;
  const base = (VOICE[who] ?? VOICE.ustaz) * (0.9 + Math.random() * 0.24);
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(base, at);
  osc.frequency.exponentialRampToValueAtTime(base * 0.9, at + 0.07);
  filter.type = 'lowpass';
  filter.frequency.value = base * 5; // a vowel, not a beep
  filter.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.05, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.085);
  osc.connect(filter).connect(g).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + 0.1);
}

// ---------- the surroundings (Suasana) ----------

const AMBIENCE_LEVEL = 0.6; // of the sounds' own levels, which are already low
let ambienceOn = false; // the player's setting
const holds = new Set(); // why it is silent now: 'oral' (the mic listens), 'hidden'
let ambience = null; // { master, sources, birdTimer, stopTimer }

/** The player's Suasana switch. */
export function setAmbience(on) {
  ambienceOn = on;
  refreshAmbience();
}

/** Silences the surroundings for a reason (`on`), or lets them back when no reason is left. */
export function holdAmbience(reason, on) {
  if (on) holds.add(reason);
  else holds.delete(reason);
  refreshAmbience();
}

/** Whether the surroundings are playing now (for the tests in the browser). */
export const ambiencePlaying = () => Boolean(ambience && !ambience.stopTimer);

function refreshAmbience() {
  const want = ambienceOn && !muted && !quiet && !holds.size && ctx?.state === 'running';
  if (want) startAmbience();
  else stopAmbience();
}

/** Brown noise (soft, low, like air moving), a few seconds of it to loop. */
function breezeBuffer() {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  // Ease the loop's seam.
  for (let i = 0; i < 2000; i++) {
    const k = i / 2000;
    d[len - 1 - i] = d[len - 1 - i] * k + d[i] * (1 - k);
  }
  return buf;
}

function startAmbience() {
  if (ambience?.stopTimer) {
    // Coming back while fading out: fade in again.
    clearTimeout(ambience.stopTimer);
    ambience.stopTimer = 0;
    ambience.master.gain.cancelScheduledValues(ctx.currentTime);
    ambience.master.gain.setTargetAtTime(AMBIENCE_LEVEL, ctx.currentTime, 0.6);
    scheduleBird();
    return;
  }
  if (ambience) return;
  const at = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, at);
  master.gain.setTargetAtTime(AMBIENCE_LEVEL, at, 0.8); // a slow fade in
  master.connect(ctx.destination);
  // The breeze: low noise, rising and falling slowly.
  const air = ctx.createBufferSource();
  air.buffer = breezeBuffer();
  air.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  lp.Q.value = 0.4;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.03;
  const swell = ctx.createOscillator(); // a breath of wind every 12 s or so
  swell.frequency.value = 0.08;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.018;
  swell.connect(swellDepth).connect(airGain.gain);
  const sweep = ctx.createOscillator();
  sweep.frequency.value = 0.05;
  const sweepDepth = ctx.createGain();
  sweepDepth.gain.value = 180;
  sweep.connect(sweepDepth).connect(lp.frequency);
  air.connect(lp).connect(airGain).connect(master);
  for (const n of [air, swell, sweep]) n.start(at);
  ambience = { master, sources: [air, swell, sweep], birdTimer: 0, stopTimer: 0 };
  scheduleBird();
}

function scheduleBird() {
  clearTimeout(ambience.birdTimer);
  ambience.birdTimer = setTimeout(() => {
    if (!ambience || ambience.stopTimer) return;
    bird();
    scheduleBird();
  }, 5000 + Math.random() * 9000);
}

/** A small bird outside the window: two to five quick, quiet chirps, to one side or the other. */
function bird() {
  if (ctx.state !== 'running') return;
  const out = ctx.createGain();
  out.gain.value = 0.5 + Math.random() * 0.5; // near or further away
  let dest = out;
  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() * 2 - 1) * 0.7;
    out.connect(pan);
    dest = pan;
  }
  dest.connect(ambience.master);
  const f0 = 2600 + Math.random() * 1600;
  const n = 2 + Math.floor(Math.random() * 4);
  const up = Math.random() < 0.5;
  let t = ctx.currentTime + 0.05;
  for (let i = 0; i < n; i++) {
    const len = 0.06 + Math.random() * 0.06;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f = f0 * (0.94 + Math.random() * 0.12);
    osc.frequency.setValueAtTime(up ? f * 0.8 : f * 1.15, t);
    osc.frequency.exponentialRampToValueAtTime(up ? f * 1.2 : f * 0.85, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + len + 0.02);
    t += len + 0.05 + Math.random() * 0.1;
  }
}

function stopAmbience() {
  const a = ambience;
  if (!a || a.stopTimer) return;
  clearTimeout(a.birdTimer);
  if (!ctx || ctx.state !== 'running') {
    // Nothing would play the fade: end it now.
    for (const n of a.sources) try { n.stop(); } catch { /* already stopped */ }
    a.master.disconnect();
    ambience = null;
    return;
  }
  a.master.gain.cancelScheduledValues(ctx.currentTime);
  a.master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  a.stopTimer = setTimeout(() => {
    for (const n of a.sources) try { n.stop(); } catch { /* already stopped */ }
    a.master.disconnect();
    if (ambience === a) ambience = null;
  }, 1500);
}
