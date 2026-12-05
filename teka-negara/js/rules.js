// Teka Negara's rules: the levels, which countries a game asks, the Cabaran Harian, the four
// choices of Mudah, reading a typed answer, the hints and the points. Pure and seeded, so
// tests/rules.test.mjs checks them.
//
// Points for a country named: 400, plus up to 600 for the time left (the clock runs from the
// moment it shows, the camera's flight included), then
//   × 1, 0.6 or 0.3 for naming it on the first, second or third try (Mudah: one try);
//   × the hints used on it: Huruf Pertama 0.6, Bendera 0.5, Ibu Negara 0.5 (they multiply);
//   × the level (Mudah 0.35, Biasa 1, Sukar 1.5);
//   × 1.1 for each country named in a row before it, up to × 1.5 (a miss or Pas ends the run).
// Nothing for a country not named. So a country is worth at most 2,250 (Sukar, at once, in a run).
// Zoom Keluar costs 10 off the game's score as soon as it is used, named or not (a game counts
// at least 0). Pas only from PAS_AFTER_S: skipping every country not known at once would
// otherwise earn more a minute than trying (the boards add up every game). Sempadan negara
// (borders shown all game) is only a look, and changes no points.
import { COUNTRIES, countryById } from './countries.js';
import { mulberry32, hashString, shuffle } from '../../shared/rng.js';

export const ROUND_S = 25; // seconds a country
export const ROUNDS = 10; // countries a game (Mudah, Biasa, Sukar, the daily)
export const MIN_ANSWER_S = 1; // an answer counts only this long after the country shows
export const PAS_AFTER_S = 12; // Pas only once this much of the clock has gone
export const TRY_FACTOR = [1, 0.6, 0.3];
export const BASE_POINTS = 400;
export const TIME_POINTS = 600; // all of it with the whole clock left
/**
 * Once each a country, cheapest first. zoom: the camera pulls back, for `cost` off the score
 * at once. The rest, for `factor` × that country's points (they multiply): huruf: the first
 * letter of its Malay name (narrows it down); bendera: its flag, and ibu: its continent and
 * capital (each names it outright for someone who knows them).
 */
export const HINTS = {
  zoom: { name: 'Zoom Keluar', cost: 10 },
  huruf: { name: 'Huruf Pertama', factor: 0.6 },
  bendera: { name: 'Bendera', factor: 0.5 },
  ibu: { name: 'Ibu Negara', factor: 0.5 },
};
/** The points the hints `keys` cost off the score (the flat ones). */
export const hintCost = (keys) => [...keys].reduce((sum, k) => sum + (HINTS[k]?.cost ?? 0), 0);
/** × a country's points for the hints `keys` used on it. */
export const hintFactor = (keys) => [...keys].reduce((f, k) => f * (HINTS[k]?.factor ?? 1), 1);
/** What a hint costs, as shown: "−10 mata" or "−50%" (of the country's points). */
export const hintLabel = (key) => {
  const { cost, factor } = HINTS[key];
  return cost ? `−${cost} mata` : `−${Math.round((1 - factor) * 100)}%`;
};
/** The hints a level offers: not Bendera in Mudah, whose four choices show their flags (it would give the answer). */
export const hintsFor = (level) => Object.keys(HINTS).filter((k) => !(k === 'bendera' && LEVELS[level]?.choice));
/** Huruf Pertama: the first letter of the country's Malay name. */
export const firstLetter = (id) => countryById.get(id).name[0].toUpperCase();
export const STREAK_STEP = 0.1;
export const STREAK_MAX = 5;

/**
 * choice: pick one of four (Mudah) or type the name · tiers: which countries · weight: × points ·
 * tries: guesses a country · endless: Survival, until a country is missed.
 */
export const LEVELS = {
  mudah: { name: 'Mudah', choice: true, tiers: [1, 2], weight: 0.35, tries: 1, desc: 'Pilih satu daripada empat. Negara terkenal.' },
  biasa: { name: 'Biasa', choice: false, tiers: [1, 2], weight: 1, tries: 3, desc: 'Taip nama negara. Negara terkenal.' },
  sukar: { name: 'Sukar', choice: false, tiers: [1, 2, 3], weight: 1.5, tries: 3, desc: 'Taip nama. Semua negara, termasuk yang jarang didengar.' },
  survival: { name: 'Survival', choice: false, tiers: [1, 2, 3], weight: 1, tries: 3, endless: true, desc: 'Taip nama hingga anda tersilap. Makin lama makin sukar.' },
};
export const DAILY_LEVEL = 'biasa';

/**
 * The countries a game may ask, for a level. Survival: the well-known ones (as Biasa) until 15
 * are named, then all (it doesn't start with only the best known, so restarting it isn't the
 * easiest way to score).
 */
export function poolFor(level, named = 0) {
  if (level === 'survival') {
    const tiers = named < 15 ? [1, 2] : [1, 2, 3];
    return COUNTRIES.filter((c) => tiers.includes(c.tier));
  }
  const { tiers } = LEVELS[level] ?? LEVELS.biasa;
  return COUNTRIES.filter((c) => tiers.includes(c.tier));
}

/** Today's Cabaran Harian: ROUNDS countries for everyone, from the date. */
export function dailyCountries(date) {
  const rng = mulberry32(hashString(`teka-negara:${date}`));
  return shuffle(poolFor(DAILY_LEVEL), rng).slice(0, ROUNDS).map((c) => c.id);
}

/**
 * A free game's countries (Mudah, Biasa, Sukar): ROUNDS from the level's pool, leaving out
 * `avoid` (today's daily, so free play never shows its answers) while enough remain.
 */
export function gameCountries(level, seed, avoid = []) {
  const rng = mulberry32(seed);
  const pool = poolFor(level);
  const kept = pool.filter((c) => !avoid.includes(c.id));
  return shuffle(kept.length >= ROUNDS ? kept : pool, rng).slice(0, ROUNDS).map((c) => c.id);
}

/** Survival's next country: one not asked yet, from the pool for how many are named; null when all are done. */
export function nextSurvival(rng, asked, named, avoid = []) {
  const fresh = (list) => list.filter((c) => !asked.includes(c.id));
  for (const n of [named, Infinity]) {
    const pool = fresh(poolFor('survival', n));
    const kept = pool.filter((c) => !avoid.includes(c.id));
    const from = kept.length ? kept : pool;
    if (from.length) return from[Math.floor(rng() * from.length)].id;
  }
  return null;
}

/**
 * Mudah's four choices: the answer and three others, from the same continent where it has
 * enough well-known countries, in a shuffled order.
 */
export function choicesFor(id, rng) {
  const answer = countryById.get(id);
  const known = COUNTRIES.filter((c) => c.tier >= 1 && c.tier <= 2 && c.id !== id);
  const near = known.filter((c) => c.continent === answer.continent);
  const others = shuffle(near.length >= 3 ? near : known, rng).slice(0, 3);
  return shuffle([answer, ...others], rng).map((c) => c.id);
}

// ---------- reading what's typed ----------

/** Lower case, no accents, punctuation as spaces: 'Côte d’Ivoire' → 'cote d ivoire'. */
export const normalise = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();

const keysOf = (c) => [...new Set([c.name, c.id, ...c.aka].map(normalise))];
const BY_KEY = new Map();
for (const c of COUNTRIES) for (const k of keysOf(c)) if (!BY_KEY.has(k)) BY_KEY.set(k, c.id);
/** Each typed form (normalised) and the country it names. */
export const NAME_KEYS = BY_KEY;

/** The country a typed answer names (its Malay name, the map's name or another one), or null. */
export const findCountry = (text) => BY_KEY.get(normalise(text)) ?? null;


/**
 * Countries to offer while typing: those with a name starting with what's typed, or a word of
 * one; Malay names first. Up to `limit`.
 */
export function suggestions(text, limit = 6) {
  const q = normalise(text);
  if (!q) return [];
  const score = (c) => {
    const ms = normalise(c.name);
    if (ms.startsWith(q)) return 0;
    if (ms.split(' ').some((w) => w.startsWith(q))) return 1;
    const others = keysOf(c).slice(1);
    if (others.some((k) => k.startsWith(q))) return 2;
    if (others.some((k) => k.split(' ').some((w) => w.startsWith(q)))) return 3;
    return -1;
  };
  return COUNTRIES.map((c) => ({ c, s: score(c) })).filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || a.c.name.localeCompare(b.c.name, 'ms'))
    .slice(0, limit).map((x) => x.c.id);
}

/**
 * Ibu Negara's clue: the continent and the capital, unless the capital has the country's name in
 * it (Singapura, Bandar Kuwait, Monaco…), which would give the answer away: then only that.
 */
export function capitalHint(id) {
  const { name, capital, continent, aka } = countryById.get(id);
  const cap = normalise(capital);
  const named = (list) => list.map(normalise).filter((n) => n.length >= 4);
  const same = !capital || named([name, id, ...aka]).some((n) => cap.includes(n)) || named([name, id]).some((n) => n.includes(cap));
  return { continent, capital: same ? null : capital };
}

// ---------- points ----------

/** × for the run of countries named before this one. */
export const streakFactor = (streak) => 1 + STREAK_STEP * Math.min(STREAK_MAX, Math.max(0, streak));

/**
 * Points for a country (Zoom Keluar is charged apart, as it's used). named: was it named ·
 * secondsLeft · wrong: wrong tries before it · streak: countries named in a row before it ·
 * hints: the hints used on it (keys of HINTS). Returns { points, parts }.
 */
export function roundPoints({ level, named, secondsLeft, wrong = 0, streak = 0, hints = [] }) {
  if (!named) return { points: 0, parts: null };
  const lv = LEVELS[level] ?? LEVELS.biasa;
  const time = Math.round(TIME_POINTS * Math.max(0, Math.min(1, secondsLeft / ROUND_S)));
  const tries = TRY_FACTOR[wrong] ?? 0;
  const hint = hintFactor(hints);
  const run = streakFactor(streak);
  const points = Math.round((BASE_POINTS + time) * tries * hint * lv.weight * run);
  return { points, parts: { base: BASE_POINTS, time, tries, hint, weight: lv.weight, run } };
}

/** The most a game can earn: every country at once, no hints, the run growing from the first. */
export function maxGamePoints(level, rounds = ROUNDS) {
  const { weight } = LEVELS[level] ?? LEVELS.biasa;
  let total = 0;
  for (let i = 0; i < rounds; i++) total += Math.round((BASE_POINTS + TIME_POINTS) * weight * streakFactor(i));
  return total;
}
