// Jeda: a round kept on the phone comes back as it was, its pauses aren't counted, and what can't
// go on (another format, another day's Cabaran Harian, edited points) isn't taken back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAUSE_V, RESUME_MIN_S, playedMs, snapshot, validSaved, resumeLeft, roundFrom } from '../js/pause.js';
import { MAX_EACH } from '../js/rules.js';

const TODAY = '2026-12-08';
const qs = Array.from({ length: 10 }, (_, i) => ({ type: 'sambung', surah: 112, ayah: 1 + (i % 4) }));

/** A round 3 answers in, the 4th question open with 12 s left and Mudah's first try spent. */
function midRound(extra = {}) {
  return {
    questions: qs,
    answers: [{ points: 20 }, { points: 0 }, { points: 30 }],
    i: 3, level: 'mudah', scope: [112], title: 'Al-Ikhlas', daily: false, date: null, review: false,
    playedToday: 1, x: 1, points: 50, streak: 1, bestStreak: 1,
    started: 1000, pausedMs: 0, pausedAt: 0,
    phase: 'answer', clock: { left: 12 }, firstWrong: 2, finished: false, leaving: false,
    ...extra,
  };
}

test('playedMs leaves out the pauses, the one going on now too', () => {
  const r = { started: 0, pausedMs: 0, pausedAt: 0 };
  assert.equal(playedMs(r, 10_000), 10_000);
  assert.equal(playedMs({ ...r, pausedMs: 3000 }, 10_000), 7000);
  assert.equal(playedMs({ ...r, pausedMs: 3000, pausedAt: 8000 }, 10_000), 5000);
  assert.equal(playedMs({ started: 0, pausedMs: 20_000, pausedAt: 0 }, 10_000), 0);
});

test('a kept round comes back as it was: answers, points, streaks, time played, the open question', () => {
  const r = midRound({ pausedMs: 2000 });
  const s = snapshot(r, { now: 31_000, today: TODAY, savedAt: 1 });
  assert.equal(s.v, PAUSE_V);
  assert.equal(s.elapsed, 28); // 30 s since it began, 2 of them paused
  assert.equal(s.date, TODAY);
  assert.deepEqual(s.at, { i: 3, left: 12, wrong: 2 });
  assert.equal(validSaved(s, { daily: false, today: TODAY }), s);
  const back = roundFrom(JSON.parse(JSON.stringify(s)), 500_000);
  assert.deepEqual(back.answers, r.answers);
  assert.equal(back.i, 2); // the next to ask is answers.length
  for (const k of ['level', 'title', 'points', 'streak', 'bestStreak', 'x', 'playedToday']) assert.equal(back[k], r[k], k);
  assert.equal(playedMs(back, 500_000), 28_000);
  assert.equal(back.phase, 'intro');
  assert.equal(back.finished, false);
});

test('only a question with no answer yet is kept open', () => {
  assert.equal(snapshot(midRound({ answers: [...midRound().answers, { points: 0 }] }), { now: 2000, today: TODAY }).at, null);
  assert.equal(snapshot(midRound({ phase: 'intro' }), { now: 2000, today: TODAY }).at, null);
  assert.equal(snapshot(midRound({ clock: null }), { now: 2000, today: TODAY }).at, null);
});

test('what cannot go on is not taken back', () => {
  const s = snapshot(midRound(), { now: 2000, today: TODAY });
  const ok = (x, o = { daily: false, today: TODAY }) => validSaved(x, o) !== null;
  assert.ok(ok(s));
  assert.ok(!ok(null));
  assert.ok(!ok({ ...s, v: PAUSE_V + 1 }));
  assert.ok(!ok({ ...s, questions: [] }));
  assert.ok(!ok({ ...s, answers: Array(11).fill({ points: 0 }) }));
  assert.ok(!ok(s, { daily: true, today: TODAY }), 'a written round is not a Cabaran Harian');
  // Points edited on the phone: the total, or one answer past what a question can earn.
  assert.ok(!ok({ ...s, points: 1600 }));
  assert.ok(!ok({ ...s, answers: [{ points: MAX_EACH + 1 }], points: MAX_EACH + 1 }));
  // A skip's points come off the total: they still add up.
  assert.ok(ok({ ...s, answers: [{ points: 20 }, { points: -8 }], points: 12 }));
});

test('a Cabaran Harian goes on only on its own day', () => {
  const r = midRound({ daily: true, date: TODAY, title: 'Cabaran Harian' });
  const s = snapshot(r, { now: 2000, today: TODAY });
  assert.equal(s.date, TODAY);
  assert.ok(validSaved(s, { daily: true, today: TODAY }));
  assert.equal(validSaved(s, { daily: true, today: '2026-12-09' }), null);
  assert.equal(validSaved(s, { daily: false, today: TODAY }), null);
});

test('an open question comes back with the time it had left, never less than a few seconds', () => {
  assert.equal(resumeLeft(30, 12), 12);
  assert.equal(resumeLeft(30, 0.4), RESUME_MIN_S);
  assert.equal(resumeLeft(30, 99), 30);
  assert.equal(resumeLeft(30, undefined), 30);
});
