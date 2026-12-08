// Huffaz Cilik's rules: grades, marks, the clock, points and their limits, progress and revision,
// and surah names typed in Rumi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gradeFor, percent, partFor, timeLimit, timeBonus, combo, pointsFor, summary, MEANING_WEIGHT, weightOf, LEVEL_X, oralPercent,
  updateSurah, isHafal, starsFor, dueToday, updateStreak, streakNow, addDays, nameKey, judgeName, oralCovered, autoCap,
  MAX_EACH, MAX_POINTS, MAX_PER_SEC, BOARD_LIMITS, ROUND, LEVELS, FASTEST_S, SKIP_PART,
  dailyLevel, DAILY_LEVELS, dueCount, roundX, scopeKey, FOCUS_X, REPEAT_X,
} from '../js/rules.js';
import { NAMES } from '../js/names.js';
import { TYPES } from '../js/bank.js';

test('the tahfiz grades and their stars', () => {
  assert.equal(gradeFor(100).name, 'Mumtaz');
  assert.equal(gradeFor(90).stars, 3);
  assert.equal(gradeFor(89).name, 'Jayyid Jiddan');
  assert.equal(gradeFor(80).stars, 2);
  assert.equal(gradeFor(65).name, 'Jayyid');
  assert.equal(gradeFor(50).name, 'Maqbul');
  assert.equal(gradeFor(50).stars, 0);
  assert.equal(gradeFor(49).name, 'Ulang Lagi');
  assert.equal(gradeFor(0).name, 'Ulang Lagi');
});

test('the part right of each kind of answer', () => {
  assert.equal(partFor({}, { kind: 'choice', right: true, tries: 1 }), 1);
  assert.equal(partFor({}, { kind: 'choice', right: true, tries: 2 }), 0.5);
  assert.equal(partFor({}, { kind: 'choice', right: false }), 0);
  assert.equal(partFor({}, { kind: 'share', right: 3, total: 4 }), 0.75);
  assert.equal(partFor({}, { kind: 'word', verdict: 'close' }), 0.5);
  assert.equal(partFor({}, { kind: 'word', verdict: 'right', timeout: true }), 0, 'out of time is 0');
  assert.equal(partFor({}, null), 0);
  assert.equal(percent([1, 0.5, 0, 1]), 63);
});

test('the clock: by the input, more on Mudah, and Tulis Ayat by its words', () => {
  assert.equal(timeLimit({ input: 'choice' }, 'sederhana'), 20);
  assert.equal(timeLimit({ input: 'choice' }, 'mudah'), 30);
  assert.equal(timeLimit({ input: 'match' }, 'mahir'), 40);
  assert.equal(timeLimit({ input: 'type', type: 'isi' }, 'mahir'), 45);
  assert.equal(timeLimit({ input: 'type', type: 'tulis', words: [1, 2, 3, 4] }, 'mahir'), 80);
  assert.equal(timeLimit({ input: 'choice', type: 'dengar' }, 'sederhana'), 30, 'time to listen first');
  assert.equal(timeBonus(20, 20), 0.3);
  assert.equal(timeBonus(10, 20), 0.15);
  assert.equal(timeBonus(0, 20), 0);
  assert.equal(timeBonus(-3, 20), 0);
  assert.equal(timeBonus(20, 20, 'mahir'), 0.3);
  assert.equal(timeBonus(20, 20, 'mudah'), 0, 'no race on Mudah');
});

test('points: twice the marks, by level, time, streak and the round; nothing for a wrong answer', () => {
  assert.deepEqual([1, 2, 3, 5, 6, 9].map(combo), [1, 1, 1.5, 1.5, 2, 2]);
  assert.equal(pointsFor({ part: 1, level: 'mudah', left: 0, limit: 20, streak: 1 }), 20);
  assert.equal(pointsFor({ part: 1, level: 'mudah', left: 30, limit: 30, streak: 1 }), 20, 'no time bonus on Mudah');
  assert.equal(pointsFor({ part: 1, level: 'sederhana', left: 20, limit: 20, streak: 1 }), 52);
  assert.equal(pointsFor({ part: 1, level: 'mahir', left: 20, limit: 20, streak: 6 }), 156);
  assert.equal(pointsFor({ part: 1, level: 'mahir', left: 20, limit: 20, streak: 6, x: FOCUS_X }), 195);
  assert.equal(pointsFor({ part: 1, level: 'mudah', left: 0, limit: 20, streak: 1, x: REPEAT_X }), 10);
  assert.equal(pointsFor({ part: 0.5, level: 'mahir', left: 20, limit: 20, streak: 0 }), 30, 'no time bonus for a part');
  assert.equal(pointsFor({ part: 0, level: 'mahir', left: 20, limit: 20, streak: 9 }), 0);
});

test('the round\'s multiplier: the whole Juz and Ulang Kaji more, the same surah a third time a day less', () => {
  assert.equal(roundX({ scope: [], daily: true }), 1.25);
  assert.equal(roundX({ scope: [], playedToday: 9 }), 1.25, 'the whole Juz is never halved');
  assert.equal(roundX({ scope: [112] }), 1);
  assert.equal(roundX({ scope: [112], playedToday: 1 }), 1);
  assert.equal(roundX({ scope: [112], playedToday: 2 }), 0.5);
  assert.equal(roundX({ scope: [112, 113], review: true }), 1.25);
  assert.equal(roundX({ scope: [112, 113], review: true, playedToday: 2 }), 0.625);
  assert.equal(scopeKey([114, 112, 113]), '112,113,114');
  assert.equal(scopeKey([]), '');
});

test('the limits follow from the rules and stay within the board\'s', () => {
  assert.equal(MAX_EACH, 195);
  // The streak builds from the first answer: ×1, ×1, ×1.5 three times, ×2 five times.
  assert.equal(MAX_POINTS, 98 * 2 + 146 * 3 + 195 * 5);
  assert.ok(MAX_POINTS <= BOARD_LIMITS.maxPoints);
  assert.ok(MAX_PER_SEC <= BOARD_LIMITS.maxPerSec);
  // No level, time or streak earns more than MAX_EACH.
  for (const level of LEVELS) for (const streak of [0, 3, 6, 50]) for (const x of [REPEAT_X, 1, FOCUS_X]) {
    assert.ok(pointsFor({ part: 1, level, left: 100, limit: 20, streak, x }) <= MAX_EACH);
  }
  // A perfect round answered as fast as allowed stays within the per-second limit.
  assert.ok(MAX_POINTS / (ROUND * FASTEST_S) <= BOARD_LIMITS.maxPerSec);
  // So does any part of one (a round cut short is recorded with the questions answered).
  assert.ok(MAX_EACH / FASTEST_S <= BOARD_LIMITS.maxPerSec);
});

test('Langkau: 2 marks off the question, 4, 8 or 12 points off, and worse than a wrong answer', () => {
  const q = { type: 'sambung', input: 'choice' };
  assert.equal(SKIP_PART, -0.2);
  assert.equal(partFor(q, { kind: 'choice', right: false, skip: true }), SKIP_PART);
  // Even with something typed or placed before skipping, a skip is a skip.
  assert.equal(partFor(q, { kind: 'share', right: 3, total: 4, skip: true }), SKIP_PART);
  assert.ok(partFor(q, { kind: 'choice', right: false, skip: true }) < partFor(q, { kind: 'choice', right: false }));
  assert.deepEqual(LEVELS.map((level) => pointsFor({ part: SKIP_PART, level, left: 20, limit: 20, streak: 0 })), [-4, -8, -12]);
  assert.equal(pointsFor({ part: SKIP_PART, level: 'mahir', left: 20, limit: 20, streak: 0, x: FOCUS_X }), -12, 'no multiplier on a skip');
  assert.equal(pointsFor({ part: 0, level: 'mahir', left: 20, limit: 20, streak: 9 }), 0);
});

test('skips can\'t take the marks or the percentage below 0', () => {
  const qs = Array.from({ length: 3 }, () => ({ type: 'sambung', input: 'choice' }));
  const skip = { kind: 'choice', right: false, skip: true, points: 0 };
  const s = summary(qs, [skip, skip, { kind: 'choice', right: false, points: 0 }]);
  assert.equal(s.marks, 0);
  assert.equal(s.pct, 0);
  assert.equal(s.skipped, 2);
  assert.equal(s.missed.length, 3);
  assert.equal(percent([1, SKIP_PART]), 40);
});

test('a round\'s summary', () => {
  const qs = [{ surah: 114 }, { surah: 114 }, { surah: 113 }, { surah: 113 }];
  const ans = [
    { kind: 'choice', right: true, tries: 1, points: 13 },
    { kind: 'choice', right: true, tries: 1, points: 13 },
    { kind: 'word', verdict: 'close', points: 5 },
    { kind: 'choice', right: false, points: 0 },
  ];
  const s = summary(qs, ans);
  assert.equal(s.pct, 63);
  assert.equal(s.marks, 25);
  assert.equal(s.outOf, 40);
  assert.equal(s.points, 31);
  assert.equal(s.right, 2);
  assert.equal(s.bestStreak, 2);
  assert.equal(s.missed.length, 2);
  assert.deepEqual(s.bySurah, { 114: 100, 113: 25 });
  assert.equal(s.grade.name, 'Maqbul');
});

test('oral marks: right 1, helped 0.5, missed 0', () => {
  assert.equal(oralPercent(['ok', 'ok', 'ok', 'ok']), 100);
  assert.equal(oralPercent(['ok', 'help', 'miss', 'ok']), 63);
  assert.equal(oralPercent(['ok', null]), 50);
  assert.equal(oralPercent([]), 0);
});

test('progress: best marks, the Leitner box, and when a surah is due', () => {
  let p = updateSurah(undefined, { kind: 'tulis', pct: 95, date: '2026-12-01' });
  assert.equal(p.box, 1);
  assert.equal(p.due, '2026-12-03');
  // Mumtaz again the same day doesn't climb twice.
  p = updateSurah(p, { kind: 'lisan', pct: 92, date: '2026-12-01' });
  assert.equal(p.box, 1);
  p = updateSurah(p, { kind: 'tulis', pct: 100, date: '2026-12-03' });
  assert.equal(p.box, 2);
  assert.equal(p.due, '2026-12-07');
  assert.ok(isHafal(p));
  assert.equal(starsFor(p), 3);
  // A weak test sends it back to the first box, but the best mark stays.
  p = updateSurah(p, { kind: 'tulis', pct: 40, date: '2026-12-07' });
  assert.equal(p.box, 0);
  assert.equal(p.tulis, 100);
  assert.equal(p.due, '2026-12-08');
  assert.ok(!isHafal({ tulis: 100, lisan: 70 }));
});

test('what to revise today: overdue first, else the next new surahs from An-Nas', () => {
  const order = [110, 111, 112, 113, 114];
  assert.deepEqual(dueToday({}, '2026-12-05', order), [114, 113, 112]);
  const progress = {
    114: { last: '2026-12-01', due: '2026-12-02', tulis: 90, lisan: 90 },
    113: { last: '2026-12-01', due: '2026-12-04', tulis: 50, lisan: 0 },
    112: { last: '2026-12-04', due: '2026-12-09', tulis: 90, lisan: 90 },
  };
  assert.deepEqual(dueToday(progress, '2026-12-05', order), [114, 113]);
  assert.deepEqual(dueToday(progress, '2026-12-01', order), [111, 110], 'none due: new ones');
});

test('Istiqamah: days in a row', () => {
  let s = updateStreak(null, '2026-12-01');
  assert.deepEqual(s, { last: '2026-12-01', days: 1 });
  s = updateStreak(s, '2026-12-01');
  assert.equal(s.days, 1);
  s = updateStreak(s, '2026-12-02');
  assert.equal(s.days, 2);
  assert.equal(streakNow(s, '2026-12-03'), 2);
  assert.equal(streakNow(s, '2026-12-04'), 0);
  s = updateStreak(s, '2026-12-05');
  assert.equal(s.days, 1);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('surah names typed in Rumi', () => {
  for (const t of ['An-Nas', 'annas', 'al nas', 'Nas', 'surah an-naas']) assert.equal(judgeName(114, t), 'right', t);
  for (const t of ["Al-'Asr", 'asr', 'al asr']) assert.equal(judgeName(103, t), 'right', t);
  assert.equal(judgeName(110, 'An-Nasr'), 'right');
  assert.equal(nameKey('An-Nasr') === nameKey("Al-'Asr"), false);
  assert.equal(judgeName(114, 'An-Nasr'), 'wrong', 'another surah\'s name');
  assert.equal(judgeName(112, 'ikhlass'), 'right');
  assert.equal(judgeName(112, 'iklhas'), 'close');
  assert.equal(judgeName(108, 'kausar'), 'right');
  assert.equal(judgeName(94, 'alam nasyrah'), 'right');
  assert.equal(judgeName(111, 'tabbat'), 'right');
  assert.equal(judgeName(111, ''), 'wrong');
  // Each surah's names are its own.
  const keys = new Map();
  for (const [no, n] of Object.entries(NAMES)) {
    for (const k of new Set([n.ms, ...n.alias].map(nameKey))) {
      assert.ok(!keys.has(k) || keys.get(k) === no, `${k}: ${keys.get(k)} and ${no}`);
      keys.set(k, no);
    }
    for (const t of [n.ms, ...n.alias]) assert.equal(judgeName(Number(no), t), 'right', t);
  }
});

test('oral marks by ayah: a part of a surah can\'t pass all of it', () => {
  const date = '2026-12-07';
  // An-Naba' (40 ayat): ayat 1–10 perfect, then 11–20.
  const first = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 100]));
  let p = updateSurah({ tulis: 100 }, { kind: 'lisan', pct: 100, date, ayat: first, total: 40 });
  assert.equal(p.lisan, 0, 'no surah mark from 10 of 40 ayat');
  assert.equal(oralCovered(p), 10);
  assert.equal(isHafal(p), false);
  // The rest, ayah by ayah best kept: once all 40 are in, the surah's mark is their average.
  const rest = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 11, 80]));
  p = updateSurah(p, { kind: 'lisan', pct: 80, date, ayat: rest, total: 40 });
  assert.equal(oralCovered(p), 40);
  assert.equal(p.lisan, 85);
  assert.equal(isHafal(p), true);
  // A worse later try of an ayah keeps its best; ayat outside the surah are ignored.
  p = updateSurah(p, { kind: 'lisan', pct: 0, date, ayat: { 1: 0, 41: 100 }, total: 40 });
  assert.equal(p.lisanAyat[1], 100);
  assert.equal(p.lisanAyat[41], undefined);
  assert.equal(p.lisan, 85);
});

test("Cabaran Harian's level goes by the day of the week", () => {
  assert.equal(dailyLevel('2026-12-05'), 'mudah'); // Sabtu
  assert.equal(dailyLevel('2026-12-06'), 'mudah'); // Ahad
  for (const d of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']) assert.equal(dailyLevel(d), 'sederhana'); // Isnin–Khamis
  assert.equal(dailyLevel('2026-12-11'), 'mahir'); // Jumaat
  assert.equal(DAILY_LEVELS.length, 7);
  for (const l of DAILY_LEVELS) assert.ok(LEVELS.includes(l));
});

test('dueCount counts every started surah that is due, not just the three listed', () => {
  const today = '2026-12-07';
  const p = {
    114: { last: '2026-12-01', due: '2026-12-02' },
    113: { last: '2026-12-01', due: '2026-12-07' },
    112: { last: '2026-12-06', due: '2026-12-08' },
    111: { last: '2026-12-01', due: '2026-12-03' },
    110: { last: '2026-12-01', due: '2026-12-04' },
  };
  const order = [110, 111, 112, 113, 114, 109];
  assert.equal(dueCount(p, today, order), 4);
  assert.equal(dueToday(p, today, order).length, 3);
  assert.equal(dueCount({}, today, order), 0);
});

test('the Rumi keyboard writes a surah name with its capitals, and it is judged right', () => {
  const type = (keys) => [...keys].reduce((v, k) => v + autoCap(v, k), '');
  assert.equal(type('al-lail'), 'Al-Lail');
  assert.equal(type("al-'asr"), "Al-'Asr");
  assert.equal(type("'abasa"), "'Abasa");
  assert.equal(type("an-nazi'at"), "An-Nazi'at");
  assert.equal(type("al-a'la"), "Al-A'la");
  assert.equal(type('asy-syams'), 'Asy-Syams');
  // Every surah's own name, typed in small letters, comes out as it is written.
  for (const [no, n] of Object.entries(NAMES)) {
    assert.equal(type(n.ms.toLowerCase()), n.ms, n.ms);
    assert.equal(judgeName(Number(no), type(n.ms.toLowerCase())), 'right', n.ms);
  }
});

test('a round ended early counts its unanswered questions as 0, and does not list them to revise', () => {
  const qs = Array.from({ length: 10 }, (_, i) => ({ type: 'sambung', surah: 112, ayah: 1 + (i % 4) }));
  const right = { kind: 'choice', right: true, tries: 1, points: 20 };
  const s = summary(qs, Array(6).fill(right));
  assert.equal(s.pct, 60);
  assert.equal(s.grade.key, 'maqbul');
  assert.equal(s.marks, 60);
  assert.equal(s.outOf, 100);
  assert.equal(s.right, 6);
  assert.equal(s.unanswered, 4);
  assert.equal(s.missed.length, 0);
});

test('questions on meaning are worth 15 marks and 1.5 times the points, never more than Mahir', () => {
  const maksud = { type: 'maksud', surah: 112, ayah: 1 };
  const padanMeaning = { type: 'padan', surah: 112, ayah: 1, meaning: true };
  const padanNames = { type: 'padan', surah: null };
  assert.equal(weightOf(maksud), MEANING_WEIGHT);
  assert.equal(weightOf(padanMeaning), MEANING_WEIGHT);
  assert.equal(weightOf(padanNames), 1);
  const right = { kind: 'choice', right: true, tries: 1 };
  const wrong = { kind: 'choice', right: false, tries: 1 };
  // One maksud right (15) and one other wrong (0 of 10): 15 of 25 is 60%.
  const s = summary([maksud, { type: 'sambung', surah: 112, ayah: 2 }], [right, wrong]);
  assert.equal(s.marks, 15);
  assert.equal(s.outOf, 25);
  assert.equal(s.pct, 60);
  assert.equal(pointsFor({ part: 1, level: 'sederhana', left: 0, limit: 20, streak: 1, weight: MEANING_WEIGHT }), 60);
  // Asked only where the level's worth times the weight stays within Mahir's: the board limits hold.
  for (const kind of ['maksud', 'padan']) for (const level of TYPES[kind].levels) {
    assert.ok(LEVEL_X[level] * MEANING_WEIGHT <= LEVEL_X.mahir, `${kind} on ${level}`);
  }
});
