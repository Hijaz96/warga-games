// Hikayat Warga's sounds: which one plays for what just happened (cueFor is pure; the synthesis
// itself needs a browser and is not run here).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cueFor, play, SOUND_NAMES } from '../js/sound.js';

const e = (tone) => ({ age: 20, text: 'x', tone });

test('a death is heard before anything else written that year', () => {
  assert.equal(cueFor([e('baik'), e('wang')], { died: true }), 'death');
});

test('the strongest tone of the year wins: sad, then good, then money, then news', () => {
  assert.equal(cueFor([e('wang'), e('baik'), e('sedih')]), 'sad');
  assert.equal(cueFor([e('wang'), e('baik')]), 'good');
  assert.equal(cueFor([e('peristiwa'), e('wang')]), 'money');
  assert.equal(cueFor([e('peristiwa'), e('')]), 'news');
});

test('a question waiting is heard when nothing else stands out; a quiet year is silent', () => {
  assert.equal(cueFor([e('')], { asks: true }), 'event');
  assert.equal(cueFor([e('baik')], { asks: true }), 'good');
  assert.equal(cueFor([e('')]), null);
  assert.equal(cueFor([]), null);
});

test('every diary tone the page styles has a sound, and every cue exists', () => {
  const css = readFileSync(new URL('../css/hidup.css', import.meta.url), 'utf8');
  const tones = [...css.matchAll(/\.sh-entry\.t-([a-z]+)/g)].map((m) => m[1]);
  assert.ok(tones.length >= 4);
  for (const t of tones) {
    const cue = cueFor([e(t)]);
    assert.ok(cue, t);
    assert.ok(SOUND_NAMES.includes(cue), cue);
  }
  for (const name of ['page', 'event', 'choose', 'ok', 'no', 'tab', 'birth', 'death', 'heir', 'drumroll', 'heartbeat']) assert.ok(SOUND_NAMES.includes(name), name);
});

test('playing before the first tap (no audio yet) does nothing and does not throw', () => {
  for (const name of SOUND_NAMES) play(name);
  play(null);
});
