// Karom's sounds, synthesised (no files to download): the flick of the striker, the clack of
// pieces meeting, the knock on the frame, a piece dropping into a pocket, and short cues for a
// foul, the Queen, a turn and the result.
let ctx = null;
let muted = false;
let noise = null;
const lastAt = {};

export const setMuted = (m) => { muted = m; };

/** Creates or wakes the audio context; call from a tap (browsers require one). */
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
}

function tone(type, from, to, gain, length, delay = 0) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, now + length * 0.9);
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + length);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + length + 0.02);
}

/** A short burst of band-passed noise: the body of a clack or a knock. */
function burst(freq, q, gain, length, delay = 0) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + length);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(now);
  src.stop(now + length + 0.02);
}

/** Not more often than every `ms` for one sound, so a cluster of contacts sounds as one. */
function throttle(name, ms) {
  const now = performance.now();
  if (now - (lastAt[name] ?? 0) < ms) return true;
  lastAt[name] = now;
  return false;
}

/**
 * flick (`n` = power 0–1) · clack (`n` = closing speed) · wall (`n` = speed) · pocket · foul ·
 * queen · turn · win · lose
 */
export function play(name, n = 1) {
  if (muted || !ctx || ctx.state !== 'running') return;
  if (name === 'flick') {
    burst(2600, 1.2, 0.18 + n * 0.25, 0.04); // the fingernail on the striker
    tone('triangle', 700 + n * 300, 300, 0.12, 0.05);
  }
  if (name === 'clack' && n > 0.4 && !throttle('clack', 35)) {
    const k = Math.min(1, n / 18);
    burst(3200, 2.5, 0.12 + k * 0.5, 0.035); // hard, smooth wood on wood: high and short
    tone('triangle', 1500 + Math.random() * 400, 900, 0.05 + k * 0.18, 0.04);
  }
  if (name === 'wall' && n > 0.6 && !throttle('wall', 50)) {
    const k = Math.min(1, n / 18);
    tone('sine', 190 + k * 60, 80, 0.12 + k * 0.4, 0.09); // the frame's dull knock
    burst(700, 1.3, 0.06 + k * 0.2, 0.05);
  }
  if (name === 'pocket' && !throttle('pocket', 80)) {
    tone('sine', 300, 95, 0.38, 0.2);
    burst(420, 0.9, 0.18, 0.12, 0.03);
  }
  if (name === 'foul') tone('sawtooth', 220, 150, 0.12, 0.32);
  if (name === 'queen') [784, 988, 1319].forEach((f, i) => tone('triangle', f, f, 0.2, 0.22, i * 0.08));
  if (name === 'turn') tone('sine', 660, 660, 0.07, 0.09);
  if (name === 'win') [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.28, 0.35, i * 0.11));
  if (name === 'lose') [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f, 0.14, 0.2, i * 0.13));
}
