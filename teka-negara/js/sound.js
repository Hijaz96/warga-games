// Teka Negara's sounds, synthesised (no files): a tap, a chime for a country named, a low buzz
// for a wrong guess, a tick in the last five seconds, a whoosh as the camera flies, and a short
// fanfare at the end.
let ctx = null;
let muted = false;

export const setMuted = (m) => { muted = m; };

/** Creates or wakes the audio context; call from a tap (browsers require one). */
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
}

function tone(type, freq, gain, length, delay = 0, slide = 0) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, now + length);
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + length);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + length + 0.02);
}

/** tap · right · wrong · tick · fly · done */
export function play(name) {
  if (muted || !ctx || ctx.state !== 'running') return;
  if (name === 'tap') tone('triangle', 880, 0.06, 0.06);
  if (name === 'right') [659, 880, 1175].forEach((f, i) => tone('triangle', f, 0.08, 0.22, i * 0.08));
  if (name === 'wrong') tone('sawtooth', 180, 0.05, 0.28, 0, 0.7);
  if (name === 'tick') tone('square', 1200, 0.02, 0.04);
  if (name === 'fly') tone('sine', 260, 0.04, 0.6, 0, 2.2);
  if (name === 'done') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, 0.07, i === 3 ? 0.4 : 0.14, i * 0.1));
}
