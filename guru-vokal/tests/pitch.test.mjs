import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../../shared/rng.js';
import { yin, rms, createTracker, hzToMidi, midiToHz, noteName } from '../js/pitch.js';

/**
 * A made-up voice: a fundamental with harmonics (weights `harm`), some breath noise, at `sr`.
 * `phase` carries on from frame to frame for a continuous note.
 */
function voice(hz, { sr = 48000, n = 2048, harm = [1, 0.6, 0.35, 0.2, 0.1], noise = 0.02, amp = 0.3, rng = mulberry32(1), phase = 0 } = {}) {
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = (phase + i) / sr;
    let s = 0;
    harm.forEach((w, k) => { s += w * Math.sin(2 * Math.PI * hz * (k + 1) * t + k * 0.7); });
    buf[i] = amp * s / harm.reduce((a, b) => a + b, 0) + noise * (rng() * 2 - 1);
  }
  return buf;
}
const cents = (a, b) => 1200 * Math.log2(a / b);

test('notes and names', () => {
  assert.equal(hzToMidi(440), 69);
  assert.ok(Math.abs(midiToHz(60) - 261.63) < 0.01);
  assert.equal(noteName(60), 'C4');
  assert.equal(noteName(57.4), 'A3');
  assert.equal(noteName(70.6), 'B4');
});

test('YIN finds the fundamental of voice-like tones across the range, at 44.1 and 48 kHz', () => {
  for (const sr of [44100, 48000]) {
    for (const hz of [82, 110, 147, 196, 262, 330, 440, 587, 784]) {
      const r = yin(voice(hz, { sr }), sr);
      assert.ok(Math.abs(cents(r.hz, hz)) < 15, `${hz} Hz at ${sr}: got ${r.hz.toFixed(1)}`);
      assert.ok(r.clarity > 0.85, `clear: ${r.clarity}`);
    }
  }
});

test('a strong second harmonic doesn\'t fool it an octave up', () => {
  for (const hz of [110, 196, 262]) {
    const r = yin(voice(hz, { harm: [0.5, 1, 0.4, 0.2] }), 48000);
    assert.ok(Math.abs(cents(r.hz, hz)) < 20, `${hz}: got ${r.hz.toFixed(1)}`);
  }
});

test('noise and a breath are not notes', () => {
  const rng = mulberry32(3);
  const hiss = new Float32Array(2048).map(() => (rng() * 2 - 1) * 0.2);
  assert.ok(yin(hiss, 48000).clarity < 0.75);
});

test('the tracker: silence is silence, a held note steadies, an octave slip is ignored, a breath is held', () => {
  const tr = createTracker();
  const dt = 1 / 60;
  const rng = mulberry32(9);
  // A quiet room for a while.
  let out;
  for (let i = 0; i < 30; i++) {
    const room = new Float32Array(2048).map(() => (rng() * 2 - 1) * 0.003);
    out = tr.update(yin(room, 48000), rms(room), dt);
  }
  assert.equal(out.voiced, false);
  // Sing G3 (196 Hz) for half a second.
  for (let i = 0; i < 30; i++) {
    const buf = voice(196, { rng, phase: i * 800 });
    out = tr.update(yin(buf, 48000), rms(buf), dt);
  }
  assert.equal(out.voiced, true);
  assert.ok(Math.abs(out.midi - hzToMidi(196)) < 0.15, `steady on G3: ${out.midi}`);
  // One frame an octave up (a YIN slip): the note doesn't move.
  out = tr.update({ hz: 392, clarity: 0.9 }, 0.2, dt);
  assert.ok(Math.abs(out.midi - hzToMidi(196)) < 0.3);
  // A breath of 0.1 s keeps the note; a long silence drops it.
  for (let i = 0; i < 6; i++) out = tr.update(null, 0.001, dt);
  assert.equal(out.voiced, true);
  for (let i = 0; i < 30; i++) out = tr.update(null, 0.001, dt);
  assert.equal(out.voiced, false);
  // A real leap of an octave, held, is believed.
  for (let i = 0; i < 20; i++) out = tr.update({ hz: 392, clarity: 0.95 }, 0.2, dt);
  assert.ok(Math.abs(out.midi - hzToMidi(392)) < 0.3, `moved up: ${out.midi}`);
});

test('the tracker follows a glide up a fifth within a quarter of a second', () => {
  const tr = createTracker();
  const dt = 1 / 60;
  for (let i = 0; i < 20; i++) tr.update({ hz: 200, clarity: 0.95 }, 0.2, dt);
  let out;
  for (let i = 0; i < 15; i++) out = tr.update({ hz: 300, clarity: 0.95 }, 0.2, dt);
  assert.ok(hzToMidi(300) - out.midi < 0.3, `reached ${out.midi}`);
});
