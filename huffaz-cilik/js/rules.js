// Huffaz Cilik's rules: marks, grades, points, time limits, and the revision schedule. Pure, no DOM
// (unit-tested in tests/rules.test.mjs).
//
// Three kinds of score, each for its own purpose:
//  * marks and the tahfiz grade (Mumtaz, Jayyid Jiddan, …): how well a test went, for the player;
//  * points: the written tests' score on the board (Papan Markah), from the marks, the level, the
//    time left and the streak;
//  * progress: each surah's best written and oral marks, when it was last revised, and when it is
//    due again (a Leitner box), on the phone only.
import { hashString } from '../../shared/rng.js';
import { NAMES } from './names.js';

export const GAME_ID = 'huffaz-cilik';

/** Questions in a written round. */
export const ROUND = 10;

export const LEVELS = ['mudah', 'sederhana', 'mahir'];
export const LEVEL_NAME = { mudah: 'Mudah', sederhana: 'Sederhana', mahir: 'Mahir' };
/** Each level's points are worth this many times Mudah's. */
export const LEVEL_X = { mudah: 1, sederhana: 2, mahir: 3 };

// ---------- marks and the grade ----------

/** A question's marks (0–10) from its part right (0–1). */
export const MARKS_EACH = 10;

/**
 * Questions on meaning (tafsir: Maksud Ayat, and Suai Padan of ayat with their meanings) are
 * worth more: 15 marks, not 10, as they ask for the ayah to be understood, not only remembered,
 * which is hard without some Arabic. Their points go up as much. They are asked on Mudah and
 * Sederhana only, so ×1.5 on Sederhana's ×2 is Mahir's ×3: no question earns more than before.
 */
export const MEANING_WEIGHT = 1.5;
export const isMeaning = (q) => q?.type === 'maksud' || Boolean(q?.meaning);
export const weightOf = (q) => (isMeaning(q) ? MEANING_WEIGHT : 1);
/** A question's full marks: 10, or 15 for a question on meaning. */
export const marksOf = (q) => MARKS_EACH * weightOf(q);

/**
 * The grades of a tahfiz oral test (syafawi), from the percentage. Maqbul passes without a star.
 * `stars` is what the map shows for a surah.
 */
export const GRADES = [
  { key: 'mumtaz', name: 'Mumtaz', ms: 'Cemerlang', from: 90, stars: 3 },
  { key: 'jayyid-jiddan', name: 'Jayyid Jiddan', ms: 'Sangat Baik', from: 80, stars: 2 },
  { key: 'jayyid', name: 'Jayyid', ms: 'Baik', from: 65, stars: 1 },
  { key: 'maqbul', name: 'Maqbul', ms: 'Lulus', from: 50, stars: 0 },
  { key: 'ulang', name: 'Ulang Lagi', ms: 'Perlu diulang', from: 0, stars: 0 },
];

export const gradeFor = (pct) => GRADES.find((g) => pct >= g.from) ?? GRADES[GRADES.length - 1];

/**
 * The percentage (0–100, whole) from each question's part right, each counting by its `weights`
 * (1 each when none are given); skips can't take it below 0.
 */
export function percent(parts, weights = null) {
  if (!parts.length) return 0;
  const w = (i) => weights?.[i] ?? 1;
  const total = parts.reduce((n, _, i) => n + w(i), 0);
  return Math.max(0, Math.round((parts.reduce((n, p, i) => n + p * w(i), 0) / total) * 100));
}

/**
 * Langkau: the answer shows at once, and the question costs 2 of its 10 marks, so skipping is
 * worse than trying (a wrong answer is 0). On the board it takes 2 points × the level's worth.
 */
export const SKIP_PART = -0.2;

/**
 * The part of a question right, by how it was answered:
 *  - choice: right first time 1; on Mudah a second try is allowed, right then 0.5; else 0;
 *  - order / match: the share of places or pairs right;
 *  - typed word: 'right' 1, 'close' (one letter off) 0.5, else 0;
 *  - a whole ayah typed: the share of words right.
 * Out of time is 0 whatever was done; skipped is SKIP_PART.
 */
export function partFor(q, answer) {
  if (answer?.skip) return SKIP_PART;
  if (!answer || answer.timeout) return 0;
  switch (answer.kind) {
    case 'choice': return answer.right ? (answer.tries > 1 ? 0.5 : 1) : 0;
    case 'share': return answer.total ? Math.max(0, Math.min(1, answer.right / answer.total)) : 0;
    case 'word': return answer.verdict === 'right' ? 1 : answer.verdict === 'close' ? 0.5 : 0;
    default: return 0;
  }
}

// ---------- the clock ----------

/** Seconds for each kind of question, before the level's allowance. */
export const BASE_TIME = { choice: 20, order: 40, match: 40, type: 45 };
/** Tulis Ayat: this, plus WRITE_PER_WORD a word. */
export const WRITE_TIME = 60;
export const WRITE_PER_WORD = 5;
/** Mudah gives half as long again. */
export const LEVEL_TIME_X = { mudah: 1.5, sederhana: 1, mahir: 1 };
/** The clock turns gold, and the teacher says to hurry, with this many seconds left. */
export const SOON_S = 5;

/** Dengar & Sambung: this much more, to hear the ayah first. */
export const LISTEN_TIME = 10;

/** A question's time limit in seconds: by its input, the level, and (Tulis Ayat) its words. */
export function timeLimit(q, level) {
  let base = q.type === 'tulis' ? WRITE_TIME + WRITE_PER_WORD * (q.words?.length ?? 0) : BASE_TIME[q.input] ?? BASE_TIME.choice;
  if (q.type === 'dengar') base += LISTEN_TIME;
  return Math.round(base * (LEVEL_TIME_X[level] ?? 1));
}

/**
 * The bonus for time left: up to +30% for an answer at once, none at the end. None on Mudah: its
 * clock is longer for children still reading slowly, not a race.
 */
export const MAX_TIME_BONUS = 0.3;
export const TIME_BONUS = { mudah: 0, sederhana: MAX_TIME_BONUS, mahir: MAX_TIME_BONUS };
export const timeBonus = (left, limit, level = 'sederhana') =>
  (limit > 0 ? (TIME_BONUS[level] ?? MAX_TIME_BONUS) * Math.max(0, Math.min(1, left / limit)) : 0);

// ---------- points (Papan Markah) ----------

/** The streak's multiplier: ×1.5 from 3 right in a row, ×2 from 6. */
export const combo = (streak) => (streak >= 6 ? 2 : streak >= 3 ? 1.5 : 1);

/**
 * The fastest a person answers a question (reading it, a tap, then Seterusnya): for the board's
 * per-second limit only. The game itself never holds an answer back.
 */
export const FASTEST_S = 1;

/** Points are worth twice the marks, so a round sits nearer the other games on the hub. */
export const POINT_SCALE = 2;

/**
 * The round's multiplier (`roundX`):
 * - ×1.25 for a round over the whole Juz (Cabaran Harian, Juz 'Amma) or Ulang Kaji (the surahs due);
 * - a round on the same surah(s) counts in full twice a day (`REPEAT_FULL`), then at half
 *   (`REPEAT_X`), so one short surah over and over isn't the way up the board. The whole Juz
 *   is never halved: its questions differ every time.
 */
export const FOCUS_X = 1.25;
export const REPEAT_FULL = 2;
export const REPEAT_X = 0.5;
/** The key a round's surahs are counted by for the day: '' for the whole Juz. */
export const scopeKey = (scope) => [...(scope ?? [])].sort((a, b) => a - b).join(',');
export function roundX({ scope, daily = false, review = false, playedToday = 0 }) {
  if (daily || !scope?.length) return FOCUS_X;
  const x = review ? FOCUS_X : 1;
  return playedToday >= REPEAT_FULL ? x * REPEAT_X : x;
}

/**
 * Points for one question: 10 × 2 (`POINT_SCALE`) × part right × the level's worth × (1 + time
 * bonus) × the combo × the round's multiplier (`x`). Only a fully right answer gets the time
 * bonus; `streak` counts it. A skip (part below 0) costs 10 × 2 × part × the level's worth:
 * −4, −8 or −12, with no bonus, combo or multiplier. The round's total never goes below 0 (the
 * game applies that), so the most a round can earn is unchanged.
 */
export function pointsFor({ part, level, left, limit, streak, x = 1, weight = 1 }) {
  const worth = MARKS_EACH * POINT_SCALE * (LEVEL_X[level] ?? 1) * weight;
  if (part < 0) return Math.round(worth * part);
  if (part === 0) return 0;
  const bonus = part >= 1 ? timeBonus(left, limit, level) : 0;
  return Math.round(worth * part * (1 + bonus) * combo(streak) * x);
}

/** The best answer (Mahir, at once, in a ×1.25 round) at a streak. */
const bestAt = (streak) => pointsFor({ part: 1, level: 'mahir', left: 1, limit: 1, streak, x: FOCUS_X });
/** The most one question can earn (×2 streak): 20 × 3 × 1.3 × 2 × 1.25 = 195. */
export const MAX_EACH = bestAt(Infinity);
/**
 * The most a round can earn: every answer best, the streak building from the first
 * (×1, ×1, ×1.5 ×3, ×2 ×5): 1,609. The board's limit (hub arked_games) is 1,650.
 */
export const MAX_POINTS = Array.from({ length: ROUND }, (_, i) => bestAt(i + 1)).reduce((a, b) => a + b, 0);
/** The most a second: one question's best in FASTEST_S, 195. The board's limit is 200. */
export const MAX_PER_SEC = MAX_EACH / FASTEST_S;
export const BOARD_LIMITS = { maxPoints: 1650, maxPerSec: 200 };

// ---------- the round ----------

export const dailySeed = (date) => hashString(`${GAME_ID}:${date}`);

/**
 * Cabaran Harian's level by the day of the week (the same for every player that day): Mudah at
 * the weekend, Sederhana on school days, Mahir on Friday. Indexed by getUTCDay(), Ahad first.
 */
export const DAILY_LEVELS = ['mudah', 'sederhana', 'sederhana', 'sederhana', 'sederhana', 'mahir', 'mudah'];
export const dailyLevel = (date) => DAILY_LEVELS[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? 'sederhana';

/** How many surahs started are due for revision on `today` (all of them, not just those listed). */
export const dueCount = (progress, today, order) => order.filter((no) => progress[no]?.last && (!progress[no].due || progress[no].due <= today)).length;

/**
 * A written round's summary from its questions and answers: marks, percentage and grade, points,
 * the best streak, and the questions missed (for the result's list). Each answer carries the
 * points it earned.
 */
/**
 * A round's marks from its questions and answers. A question left unanswered (a round ended
 * early) counts as 0 of its marks, so ending early can't make a better grade; it is not listed
 * among the ones to revise, though, as it was never seen.
 */
export function summary(questions, answers) {
  const parts = questions.map((q, i) => partFor(q, answers[i]));
  const weights = questions.map(weightOf);
  const pct = percent(parts, weights);
  let streak = 0;
  let bestStreak = 0;
  for (const p of parts) {
    streak = p >= 1 ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }
  // Each surah's own percentage, for its progress.
  const bySurah = {};
  questions.forEach((q, i) => {
    if (!q.surah) return;
    const s = (bySurah[q.surah] ??= { parts: [], weights: [] });
    s.parts.push(parts[i]);
    s.weights.push(weights[i]);
  });
  return {
    marks: Math.max(0, Math.round(parts.reduce((n, p, i) => n + p * weights[i], 0) * MARKS_EACH * 10) / 10),
    skipped: answers.filter((a) => a?.skip).length,
    outOf: weights.reduce((n, w) => n + w * MARKS_EACH, 0),
    pct,
    grade: gradeFor(pct),
    points: answers.reduce((n, a) => n + (a?.points ?? 0), 0),
    right: parts.filter((p) => p >= 1).length,
    unanswered: questions.filter((_, i) => !answers[i]).length,
    bestStreak,
    missed: questions.map((q, i) => ({ q, part: parts[i], answer: answers[i] })).filter((m) => m.answer && m.part < 1),
    bySurah: Object.fromEntries(Object.entries(bySurah).map(([no, b]) => [no, percent(b.parts, b.weights)])),
  };
}

// ---------- oral marks ----------

/** Each word recited: right 1, helped (Bantu, or a hint after a pause) 0.5, missed or wrong 0. */
export const WORD_VALUE = { ok: 1, help: 0.5, miss: 0 };

/** The oral percentage from each word's status ('ok', 'help', 'miss'; anything else counts as missed). */
export function oralPercent(statuses) {
  if (!statuses.length) return 0;
  return Math.round((statuses.reduce((n, s) => n + (WORD_VALUE[s] ?? 0), 0) / statuses.length) * 100);
}

// ---------- progress and revision ----------

/** Days until a surah is due again, by its Leitner box (0–4). */
export const INTERVALS = [1, 2, 4, 7, 14];
/** A surah counts as Hafal with both its written and oral best at Jayyid Jiddan or better. */
export const HAFAL_FROM = 80;

/** How many of a surah's ayat have been recited in an oral test (for the surah's card). */
export const oralCovered = (p) => Object.keys(p?.lisanAyat ?? {}).length;

const DAY = 86400000;
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/**
 * A surah's progress after a test of it: the best written (`tulis`) or oral (`lisan`) mark, when it
 * was last revised, its box (up at Mumtaz, back to the first below Jayyid) and when it is due.
 *
 * An oral test covers some ayat only (a part of a long surah, or three in Sambung Ayat), so it
 * gives `ayat`, each ayah's mark, and `total`, the surah's ayat: each ayah keeps its best
 * (`lisanAyat`), and `lisan` is their average only once every ayah has been recited, so a part
 * can't pass the whole surah (the map's mic, Hafal).
 */
export function updateSurah(prev, { kind, pct, date, ayat = null, total = 0 }) {
  const p = { tulis: 0, lisan: 0, box: 0, last: null, due: null, ...prev };
  if (kind === 'lisan' && ayat) {
    const best = { ...(p.lisanAyat ?? {}) };
    for (const [a, v] of Object.entries(ayat)) {
      if (Number(a) >= 1 && Number(a) <= total) best[a] = Math.max(best[a] ?? 0, v);
    }
    p.lisanAyat = best;
    const marks = Object.values(best);
    if (total && marks.length >= total) p.lisan = Math.round(marks.reduce((x, y) => x + y, 0) / total);
  } else p[kind] = Math.max(p[kind] ?? 0, pct);
  if (pct >= 90) p.box = Math.min(INTERVALS.length - 1, p.box + (p.last === date ? 0 : 1));
  else if (pct < 65) p.box = 0;
  p.last = date;
  p.due = addDays(date, INTERVALS[p.box]);
  return p;
}

export const isHafal = (p) => Boolean(p) && (p.tulis ?? 0) >= HAFAL_FROM && (p.lisan ?? 0) >= HAFAL_FROM;

/** The stars a surah shows on the map: from its best written mark. */
export const starsFor = (p) => (p ? gradeFor(p.tulis ?? 0).stars : 0);

/**
 * Up to `n` surahs to revise today: those due (the longest overdue first, then the weakest); if
 * none are, the next ones not yet started, from An-Nas back towards An-Naba' (the usual order of
 * learning Juz 30).
 */
export function dueToday(progress, today, order, n = 3) {
  const started = order.filter((no) => progress[no]?.last);
  const due = started
    .filter((no) => !progress[no].due || progress[no].due <= today)
    .sort((a, b) => (progress[a].due ?? '').localeCompare(progress[b].due ?? '') || weakest(progress[a]) - weakest(progress[b]));
  if (due.length) return due.slice(0, n);
  const fresh = [...order].sort((a, b) => b - a).filter((no) => !progress[no]?.last);
  return fresh.slice(0, n);
}
const weakest = (p) => Math.min(p.tulis ?? 0, p.lisan ?? 0);

/** Istiqamah: days in a row with a test done. `prev` is { last, days }. */
export function updateStreak(prev, today) {
  if (!prev?.last) return { last: today, days: 1 };
  const gap = daysBetween(prev.last, today);
  if (gap <= 0) return prev;
  return { last: today, days: gap === 1 ? prev.days + 1 : 1 };
}

/** The streak as it stands today: broken (0) if the last test was before yesterday. */
export const streakNow = (s, today) => (s?.last && daysBetween(s.last, today) <= 1 ? s.days : 0);

// ---------- surah names typed in Rumi ----------

/**
 * A name as a key for matching: lower case, letters only, the article taken off (al-, and the
 * forms it takes before some letters: an-n…, at-t…, asy-sy…), then spellings made one (sy/sh,
 * th/ts/s, dh/d, kh, q/k, double letters, long vowels). "An-Nas", "annas", "al nas" and "Nas" all
 * give "nas"; "An-Nasr" stays apart from "Al-'Asr".
 */
export function nameKey(s) {
  let k = String(s ?? '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/^surah?\s+/, '')
    .replace(/[^a-z]/g, '');
  const assimilated = k.match(/^a(sy|sh|[bcdfghjklmnpqrstvwxyz])(?=\1)/);
  if (k.startsWith('al') && k.length >= 5) k = k.slice(2);
  else if (assimilated) k = k.slice(1 + assimilated[1].length);
  return k
    .replace(/sy|sh/g, 's').replace(/ts|th/g, 's').replace(/dh/g, 'd').replace(/gh/g, 'g').replace(/kh/g, 'k').replace(/q/g, 'k')
    .replace(/oo|ou/g, 'u').replace(/ee/g, 'i').replace(/w/g, 'u').replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

/**
 * A letter of a surah's name as it is written: a capital to begin it and after a hyphen or a
 * space (Al-Lail), and after an apostrophe that opens a part ('Abasa, Al-'Asr) but not inside
 * one (An-Nazi'at).
 */
export function autoCap(value, k) {
  if (!/^[a-z]$/.test(k)) return k;
  const last = value.at(-1);
  if (last && /[a-z]/i.test(last)) return k;
  if (last === "'" && /[a-z]/i.test(value.at(-2) ?? '')) return k;
  return k.toUpperCase();
}

const NAME_KEYS = Object.fromEntries(Object.entries(NAMES).map(([no, n]) => [no, new Set([n.ms, ...n.alias].map(nameKey))]));

/** A typed surah name against surah `no`: 'right', 'close' (one letter off, names of 4 or more), or 'wrong'. */
export function judgeName(no, typed) {
  const k = nameKey(typed);
  if (!k) return 'wrong';
  const keys = NAME_KEYS[no];
  if (!keys) return 'wrong';
  if (keys.has(k)) return 'right';
  // Another surah's name, spelled right, is wrong, however close it looks (An-Nas, An-Nasr).
  if (Object.values(NAME_KEYS).some((other) => other !== keys && other.has(k))) return 'wrong';
  for (const key of keys) if (key.length >= 4 && editDistance(key, k) <= 1) return 'close';
  return 'wrong';
}

function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
