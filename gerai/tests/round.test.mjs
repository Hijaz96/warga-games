import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, add, nextLevel } from '../js/rules.js';
import {
  usesDailyTry, dailyUnderWay, recordsOnLeave, passesBest, teachHint, mostUrgent,
} from '../js/round.js';

const round = (over = {}) => ({ daily: true, phase: 'ready', g: { over: false, score: 0 }, ...over });

test('Cabaran Harian: the try is used when the stall opens, not on the start card', () => {
  assert.equal(usesDailyTry(round(), 'ready'), true);
  assert.equal(usesDailyTry(round(), 'paused'), false, 'Sambung after Rehat uses nothing new');
  assert.equal(usesDailyTry(round({ daily: false }), 'ready'), false);
});

test('Cabaran Harian: on its card, leaving is free; once started, it asks and counts', () => {
  const card = round();
  assert.equal(dailyUnderWay(card), false);
  assert.equal(recordsOnLeave(card), false);
  for (const phase of ['running', 'paused', 'between']) {
    assert.equal(dailyUnderWay(round({ phase })), true);
    assert.equal(recordsOnLeave(round({ phase })), true);
  }
  const ended = round({ phase: 'over', g: { over: true, score: 40 } });
  assert.equal(dailyUnderWay(ended), false);
  assert.equal(recordsOnLeave(ended), true);
});

test('Main Bebas is recorded on leaving only with points', () => {
  assert.equal(recordsOnLeave(round({ daily: false, phase: 'running' })), false);
  assert.equal(recordsOnLeave(round({ daily: false, phase: 'paused', g: { over: false, score: 12 } })), true);
});

test('passing the best score cheers once, and only if there is a best', () => {
  assert.equal(passesBest(0, 0, 50), false);
  assert.equal(passesBest(100, 90, 110), true);
  assert.equal(passesBest(100, 110, 130), false);
});

function quiet() {
  const g = createGame({ seed: 1 });
  // Level 10: the whole menu.
  for (let i = 0; i < 9; i++) { g.stage = 'clear'; nextLevel(g); }
  g.spawner = { peek: () => 1e9, next: () => null };
  return g;
}
const customer = (id, order, wait = 0, trait = null) => ({ id, kind: 'pelajar', trait, look: 0, at: 0, wait, order });

test('the first-round hint builds the most impatient customer\'s order, then points at them', () => {
  const g = quiet();
  assert.equal(teachHint(g), null, 'nobody about');
  g.counter[0] = customer(1, { nasi: true, lauk: [], air: null }, 2);
  g.counter[3] = customer(2, { nasi: true, lauk: ['rendang'], air: 'teh' }, 20);
  assert.equal(mostUrgent(g), 3);
  assert.equal(teachHint(g), 'rendang', 'a lauk brings its plate along');
  add(g, 'rendang');
  assert.equal(teachHint(g), 'teh');
  add(g, 'teh');
  assert.equal(teachHint(g), 'slot:3');
});

test('the hint sends a tray to whoever it already suits, and bins a wrong one', () => {
  const g = quiet();
  g.counter[1] = customer(1, { nasi: true, lauk: [], air: null }, 1);
  g.counter[2] = customer(2, { nasi: false, lauk: [], air: 'sirap' }, 20);
  add(g, 'nasi');
  assert.equal(teachHint(g), 'slot:1', 'the plain plate suits slot 1');
  add(g, 'telur');
  assert.equal(teachHint(g), 'bin', 'nobody wants this: start again for the urgent one');
  g.stage = 'clear';
  assert.equal(teachHint(g), null, 'between levels: nothing to tap');
});

test('the hint never sends anything to a scammer', () => {
  const g = quiet();
  g.counter[0] = customer(1, { nasi: true, lauk: [], air: null }, 7, 'scam');
  assert.equal(teachHint(g), null, 'only a scammer about: nothing to do');
  g.counter[2] = customer(2, { nasi: true, lauk: [], air: null }, 1);
  add(g, 'nasi');
  assert.equal(teachHint(g), 'slot:2', 'the same order goes to the paying customer');
});
