// The qari's audio: which file an ayah is, and a refused autoplay told apart from a failed file
// (only failed files turn the qari off for the session).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioUrl, isBlocked } from '../js/qari.js';

test('each ayah is its own file, surah and ayah in three digits', () => {
  assert.match(audioUrl(114, 6), /\/114006\.mp3$/);
  assert.match(audioUrl(78, 40), /\/078040\.mp3$/);
});

test('a refused autoplay is not a failure', () => {
  assert.equal(isBlocked({ name: 'NotAllowedError' }), true);
  assert.equal(isBlocked(Object.assign(new Error('decode'), { name: 'NotSupportedError' })), false);
  assert.equal(isBlocked(undefined), false);
});
