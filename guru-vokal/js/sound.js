// Guru Vokal's sounds, synthesised (no files). While the microphone listens, the game mostly
// avoids notes of its own: a pitched sound from the speaker would be heard as the player's voice
// and move the bird. So passing a gate is a soft whoosh, a hit a thud, the countdown clicks; the
// only pitched sounds are a very short sparkle for a note caught (and the page stops listening
// for a moment) and the fanfares at the end, after the microphone is closed.
let ctx = null;
let muted = false;
let noise = null;
let master = null;

export const setMuted = (m) => { muted = m; };
/** The one audio context, shared with the microphone. */
export const audioContext = () => ctx;

/** Creates or wakes the audio context; call from a button press (browsers require one). */
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

const level = (g) => Math.max(0.0002, g); // exponential ramps can't reach 0

function tone(type, freq, gain, length, delay = 0, to = freq) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, now + length * 0.9);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(level(gain), now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(g).connect(master);
  osc.start(now);
  osc.stop(now + length + 0.02);
}

function hiss(freq, q, gain, length, { type = 'bandpass', attack = 0.01, delay = 0, sweep = null } = {}) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, now);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, now + length);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(level(gain), now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + length);
  src.connect(f).connect(g).connect(master);
  src.start(now, Math.random() * 0.5);
  src.stop(now + length + 0.05);
}

/**
 * pass · note (n: the rung, 0–7) · hit · tick (the countdown) · go · clear · fail · star (n: which)
 * Returns how long the sound would confuse the microphone, in ms (0 for unpitched sounds).
 */
export function play(name, n = 0) {
  if (muted || !ctx || ctx.state !== 'running') return 0;
  if (name === 'pass') hiss(900, 0.7, 0.08, 0.22, { attack: 0.05, sweep: 2600 });
  if (name === 'hit') { hiss(300, 0.8, 0.4, 0.25, { type: 'lowpass', attack: 0.004 }); hiss(1800, 1.2, 0.15, 0.08); }
  if (name === 'tick') hiss(3000, 2, 0.25, 0.05, { attack: 0.002 });
  if (name === 'go') hiss(1200, 0.6, 0.25, 0.4, { attack: 0.02, sweep: 5000 });
  if (name === 'note') {
    // A short bright sparkle: two quick high partials and a shimmer.
    const f = 1568 * 2 ** ((n * 2) / 12);
    tone('sine', f, 0.07, 0.07);
    tone('sine', f * 1.5, 0.04, 0.06, 0.03);
    hiss(7000, 1, 0.05, 0.08);
    return 180;
  }
  if (name === 'star') tone('triangle', [1046.5, 1318.5, 1568][n % 3], 0.18, 0.25);
  if (name === 'clear') [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone('triangle', f, 0.22, 0.35, i * 0.1));
  if (name === 'fail') [392, 349.23, 311.13, 261.63].forEach((f, i) => tone('triangle', f, 0.15, 0.3, i * 0.14));
  return 0;
}
