// Jeda: a written round put aside, kept on the phone to go on later (main.js keeps it after Jeda,
// after each answer, and when the page goes out of sight). Pure, so the tests can run it.

import { MAX_EACH } from './rules.js';

/** The kept round's format: a different one is never taken back. */
export const PAUSE_V = 1;

/**
 * A question open when the round was put aside comes back with the time it had left, but never
 * less than this (it may have been kept with a second or less, too short to read it again).
 */
export const RESUME_MIN_S = 5;

/** How long a round has been played at `now` (ms), without its pauses (one may be on now). */
export function playedMs(r, now) {
  return Math.max(0, now - r.started - (r.pausedMs ?? 0) - (r.pausedAt ? now - r.pausedAt : 0));
}

/**
 * The round as it stands, to keep (storeSet). `open`: the question showing has no answer yet,
 * so it comes back with its time left and Mudah's spent first try.
 */
export function snapshot(r, { now, today, savedAt = Date.now() }) {
  const open = r.phase === 'answer' && Boolean(r.clock) && !r.answers[r.i];
  return {
    v: PAUSE_V,
    savedAt,
    questions: r.questions,
    answers: r.answers,
    level: r.level,
    scope: r.scope,
    title: r.title,
    daily: Boolean(r.daily),
    date: r.daily ? r.date : today,
    review: Boolean(r.review),
    playedToday: r.playedToday ?? 0,
    x: r.x ?? 1,
    points: r.points ?? 0,
    streak: r.streak ?? 0,
    bestStreak: r.bestStreak ?? 0,
    elapsed: playedMs(r, now) / 1000,
    at: open ? { i: r.i, left: r.clock.left, wrong: r.firstWrong ?? null } : null,
  };
}

/**
 * A kept round, if it can still go on: its format, its own day for a Cabaran Harian, and its
 * points as its answers earned them (a points total edited on the phone is not taken back).
 */
export function validSaved(s, { daily, today }) {
  if (s?.v !== PAUSE_V || !Array.isArray(s.questions) || !s.questions.length || !Array.isArray(s.answers)) return null;
  if (Boolean(s.daily) !== Boolean(daily)) return null;
  if (s.answers.length > s.questions.length) return null;
  if (daily && s.date !== today) return null; // a Cabaran Harian goes on only on its own day
  let sum = 0;
  for (const a of s.answers) {
    const p = a?.points ?? 0;
    if (!Number.isFinite(p) || Math.abs(p) > MAX_EACH) return null;
    sum += p;
  }
  if (Math.abs(sum - (s.points ?? 0)) > 1e-6) return null;
  return s;
}

/** The time a question open when the round was kept comes back with (of its `limit`). */
export const resumeLeft = (limit, left) => Math.min(limit, Math.max(RESUME_MIN_S, left ?? limit));

/** A round from what was kept, as main.js's startRound makes one, its clock going on at `now`. */
export function roundFrom(s, now) {
  return {
    questions: s.questions,
    answers: s.answers,
    i: s.answers.length - 1,
    level: s.level,
    scope: s.scope ?? [],
    title: s.title,
    daily: Boolean(s.daily),
    date: s.daily ? s.date : null,
    review: Boolean(s.review),
    playedToday: s.playedToday ?? 0,
    x: s.x ?? 1,
    points: s.points ?? 0,
    streak: s.streak ?? 0,
    bestStreak: s.bestStreak ?? 0,
    started: now - (s.elapsed ?? 0) * 1000,
    pausedMs: 0,
    pausedAt: 0,
    phase: 'intro',
    clock: null,
    finished: false,
    leaving: false,
  };
}
