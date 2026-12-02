// Sudoku's rules: the levels and their points, the day's puzzle, and a game in play (numbers,
// notes, erasing, undo, hints, mistakes, finishing). Pure, no DOM (tests/rules.test.mjs).
//
// Every number is checked as it goes in: a right one is locked (and clears that digit from the
// notes in its row, column and box); a wrong one shows red and is a mistake. Three mistakes end
// the game. A hint fills a cell (three a game). Undo takes back wrong numbers, notes and erases,
// never a right number, a mistake or a hint (the steps before a hint stay undoable).
//
// The undo history is a list of entries { at, cells: [[i, value, notes], …] }: the cell to select
// afterwards, and each changed cell as it was before.
import { makePuzzle, PEERS, UNITS, rowOf, colOf, boxOf, toText, fromText } from './generator.js';
import { dayNumber } from '../../shared/rng.js';

/**
 * Each level's base points and par (seconds: about a typical solve). The bases grow faster than
 * the pars, so a harder level earns more a minute, and grinding Mudah never beats Pakar.
 */
export const LEVELS = {
  mudah: { name: 'Mudah', base: 200, par: 420 },
  sederhana: { name: 'Sederhana', base: 400, par: 720 },
  susah: { name: 'Susah', base: 900, par: 1200 },
  pakar: { name: 'Pakar', base: 1500, par: 1800 },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const MAX_MISTAKES = 3;
export const MAX_HINTS = 3;
/** Points kept after 0, 1 or 2 mistakes. */
export const MISTAKE_FACTOR = [1, 0.8, 0.6];
/** Each hint takes this share of the points. */
export const HINT_COST = 0.15;
/** Anugerah Dekan (no mistake, no hint): this much more. */
export const PERFECT_BONUS = 0.1;
/** Main Bebas counts this share; Cabaran Harian counts in full. */
export const FREE_FACTOR = 0.5;
/** Cabaran Harian: this much more for each day in a row won before today, up to STREAK_MAX days. */
export const STREAK_STEP = 0.05;
export const STREAK_MAX = 5;
/** How many undo entries a saved game keeps. */
export const HISTORY_KEEP = 100;
/**
 * The most a game can score: Pakar solved at once, perfect, in Cabaran Harian on a full streak
 * (2 × 1,500 × 1.1 × 1.25 = 4,125).
 */
export const MAX_POINTS = Math.round(2 * LEVELS.pakar.base * (1 + PERFECT_BONUS) * (1 + STREAK_STEP * STREAK_MAX));

/** The streak bonus's share for `streak` days in a row won before today (0 … 0.25). */
export const streakBonus = (streak) =>
  Math.round(STREAK_STEP * Math.min(STREAK_MAX, Math.max(0, Math.floor(streak || 0))) * 100) / 100;

/**
 * Points for a solved puzzle (a lost game is 0):
 *   base + base × par / (par + seconds)   a time bonus that shrinks but never runs out: the
 *                                         whole base at once, half at par, a quarter at 3 × par
 *   × 1 / 0.8 / 0.6 for 0 / 1 / 2 mistakes, × (1 − 0.15 a hint)
 *   × 1.1 for Anugerah Dekan (no mistake, no hint)
 *   × 0.5 in Main Bebas (`free`), or × (1 + 5% a day of `streak`, up to 25%) in Cabaran Harian
 */
export function scoreFor({ level, seconds, mistakes, hints, won, free = false, streak = 0 }) {
  if (!won) return 0;
  const { base, par } = LEVELS[level];
  const bonus = base * par / (par + Math.max(0, seconds));
  let factor = (MISTAKE_FACTOR[mistakes] ?? 0) * Math.max(0, 1 - HINT_COST * hints);
  if (!mistakes && !hints) factor *= 1 + PERFECT_BONUS;
  factor *= free ? FREE_FACTOR : 1 + streakBonus(streak);
  return Math.min(MAX_POINTS, Math.round((base + bonus) * factor));
}

// ---------- the day's puzzle ----------

/** Cabaran Harian's level by weekday (0 Ahad … 6 Sabtu): easy early in the week, Pakar on Ahad. */
export const DAILY_LEVELS = ['pakar', 'mudah', 'sederhana', 'susah', 'sederhana', 'mudah', 'susah'];
const LAUNCH = '2026-11-28';
export const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const dailyLevel = (date) => DAILY_LEVELS[weekday(date)];
/** Cabaran Harian #1 is the launch day. */
export const puzzleNumber = (date) => Math.max(1, dayNumber(date) - dayNumber(LAUNCH) + 1);
export const dailySeed = (date) => `harian:${date}`;
/** The day's puzzle: { level, puzzle, solution, givens }. The same everywhere. */
export function dailyPuzzle(date) {
  const level = dailyLevel(date);
  return { level, ...makePuzzle(dailySeed(date), level) };
}

// ---------- a game ----------

/** A new game from a made puzzle. */
export function newGame({ level, puzzle, solution, daily = false, date = null }) {
  return {
    level, daily, date,
    puzzle: puzzle.slice(), solution: solution.slice(),
    values: puzzle.slice(), notes: new Array(81).fill(0),
    mistakes: 0, hints: 0, hinted: [], history: [], over: false, won: false,
  };
}

export const isGiven = (g, i) => g.puzzle[i] !== 0;
export const isRight = (g, i) => g.values[i] !== 0 && g.values[i] === g.solution[i];
export const isWrong = (g, i) => g.values[i] !== 0 && g.values[i] !== g.solution[i];
/** Whether the player may change cell i: not given, not already right. */
export const editable = (g, i) => !g.over && !isGiven(g, i) && !isRight(g, i);

/** How many of digit d are still to be placed (right ones count as placed). */
export function remaining(g, d) {
  let n = 9;
  for (let i = 0; i < 81; i++) if (g.values[i] === d && g.values[i] === g.solution[i]) n--;
  return n;
}

/** The units (0–8 rows, 9–17 columns, 18–26 boxes) through cell i that are now all right. */
function completedUnits(g, i) {
  return [rowOf(i), 9 + colOf(i), 18 + boxOf(i)].filter((u) => UNITS[u].every((j) => isRight(g, j)));
}

/** Clears digit d from the notes of i's peers. */
function clearPeerNotes(g, i, d) {
  const bit = 1 << d;
  for (const j of PEERS[i]) g.notes[j] &= ~bit;
}

/** The digits placed right in cell i's row, column and box, as a bit mask. */
export function rightPeerMask(g, i) {
  let used = 0;
  for (const j of PEERS[i]) if (isRight(g, j)) used |= 1 << g.values[j];
  return used;
}

/** Cell i's notes that clash with a right number in its row, column or box (a bit mask). */
export const noteClashes = (g, i) => g.notes[i] & rightPeerMask(g, i);

/** A right number is locked: undo entries for its cell are dropped, so undo never takes it back. */
function forgetCell(g, i) {
  g.history = g.history
    .map((e) => ({ ...e, cells: e.cells.filter(([j]) => j !== i) }))
    .filter((e) => e.cells.length);
}

function finishIfDone(g) {
  if (g.values.every((v, i) => v === g.solution[i])) { g.won = true; g.over = true; }
}

/**
 * Puts digit d in cell i. Returns null if nothing happens, else { right, units (completed),
 * won, lost }. A wrong digit is a mistake; the third ends the game.
 */
export function place(g, i, d) {
  if (!editable(g, i) || g.values[i] === d || d < 1 || d > 9) return null;
  const entry = { at: i, cells: [[i, g.values[i], g.notes[i]]] };
  g.values[i] = d;
  g.notes[i] = 0;
  const right = d === g.solution[i];
  let units = [];
  if (right) {
    clearPeerNotes(g, i, d);
    forgetCell(g, i);
    units = completedUnits(g, i);
    finishIfDone(g);
  } else {
    g.mistakes++;
    if (g.mistakes >= MAX_MISTAKES) g.over = true;
    g.history.push(entry);
  }
  return { right, units, won: g.won, lost: g.over && !g.won };
}

/** Turns note d in cell i on or off (empty cells only). Returns whether it changed. */
export function toggleNote(g, i, d) {
  if (!editable(g, i) || g.values[i] !== 0 || d < 1 || d > 9) return false;
  g.history.push({ at: i, cells: [[i, 0, g.notes[i]]] });
  g.notes[i] ^= 1 << d;
  return true;
}

/**
 * Fills every empty cell's notes with its candidates (the digits not yet placed right in its row,
 * column or box), replacing the notes there. One undo takes it all back. Returns how many cells
 * changed.
 */
export function autoNotes(g, at = -1) {
  if (g.over) return 0;
  const cells = [];
  for (let i = 0; i < 81; i++) {
    if (!editable(g, i) || g.values[i] !== 0) continue;
    const notes = 0x3fe & ~rightPeerMask(g, i);
    if (notes === g.notes[i]) continue;
    cells.push([i, 0, g.notes[i]]);
    g.notes[i] = notes;
  }
  if (cells.length) g.history.push({ at: at >= 0 ? at : cells[0][0], cells });
  return cells.length;
}

/** Clears a wrong number or the notes in cell i. Returns whether it changed. */
export function erase(g, i) {
  if (!editable(g, i) || (g.values[i] === 0 && g.notes[i] === 0)) return false;
  g.history.push({ at: i, cells: [[i, g.values[i], g.notes[i]]] });
  g.values[i] = 0;
  g.notes[i] = 0;
  return true;
}

/**
 * Takes back the last wrong number, note, erase or auto-notes; returns the cell to select, or -1.
 * Mistakes stay counted. Notes coming back never hold a digit already placed right nearby.
 */
export function undo(g) {
  if (g.over || !g.history.length) return -1;
  const e = g.history.pop();
  for (const [i, value, notes] of e.cells) {
    if (!editable(g, i)) continue;
    g.values[i] = value;
    g.notes[i] = notes & ~rightPeerMask(g, i);
  }
  return e.at;
}

/** Candidates for an empty cell from the numbers placed right so far (for a hint's choice). */
function candidateCount(g, i) {
  const used = rightPeerMask(g, i);
  let n = 0;
  for (let d = 1; d <= 9; d++) if (!(used & (1 << d))) n++;
  return n;
}

/**
 * The cell a hint fills: `at` if the player may change it, else the open cell with the fewest
 * candidates (lowest index first), the one most likely to help.
 */
export function hintCell(g, at = -1) {
  if (at >= 0 && editable(g, at)) return at;
  let best = -1, bestN = 10;
  for (let i = 0; i < 81; i++) {
    if (!editable(g, i)) continue;
    const n = candidateCount(g, i);
    if (n < bestN) { best = i; bestN = n; }
  }
  return best;
}

/**
 * Fills a cell with its answer (`at`, or one chosen by hintCell). Returns { i, d, units, won } or
 * null when no hint is left. A hint can't be undone: like a right number, it drops only its own
 * cell's undo steps, so what came before stays undoable.
 */
export function hint(g, at = -1) {
  if (g.over || g.hints >= MAX_HINTS) return null;
  const i = hintCell(g, at);
  if (i < 0) return null;
  const d = g.solution[i];
  g.values[i] = d;
  g.notes[i] = 0;
  clearPeerNotes(g, i, d);
  g.hints++;
  g.hinted.push(i);
  forgetCell(g, i);
  const units = completedUnits(g, i);
  finishIfDone(g);
  return { i, d, units, won: g.won };
}

// ---------- saving a game in progress (Cabaran Harian resumes after a reload) ----------

export function saveGame(g) {
  return {
    level: g.level, date: g.date, puzzle: toText(g.puzzle), values: toText(g.values), notes: g.notes.slice(),
    mistakes: g.mistakes, hints: g.hints, hinted: g.hinted.slice(),
    history: g.history.slice(-HISTORY_KEEP),
  };
}

const isCell = (i) => Number.isInteger(i) && i >= 0 && i < 81;

/** A saved undo history, keeping only well-formed entries for cells the player may still change. */
function restoreHistory(g, saved) {
  if (!Array.isArray(saved)) return [];
  const out = [];
  for (const e of saved.slice(-HISTORY_KEEP)) {
    if (!e || !isCell(e.at) || !Array.isArray(e.cells)) continue;
    const cells = e.cells
      .filter((c) => Array.isArray(c) && isCell(c[0]) && Number.isInteger(c[1]) && c[1] >= 0 && c[1] <= 9 && editable(g, c[0]))
      .map(([i, value, notes]) => [i, value, Number(notes) & 0x3fe]);
    if (cells.length) out.push({ at: e.at, cells });
  }
  return out;
}

/**
 * A saved game laid back over its puzzle; null if it doesn't belong to this puzzle (the generator
 * changed, or the save is damaged), so stale numbers never land on a different grid.
 */
export function restoreGame(made, saved, { daily = false, date = null } = {}) {
  if (!saved || saved.puzzle !== toText(made.puzzle) || typeof saved.values !== 'string' || saved.values.length !== 81) return null;
  const g = newGame({ level: made.level, puzzle: made.puzzle, solution: made.solution, daily, date });
  const values = fromText(saved.values);
  for (let i = 0; i < 81; i++) {
    if (isGiven(g, i)) { if (values[i] !== g.puzzle[i]) return null; continue; }
    g.values[i] = values[i];
  }
  if (Array.isArray(saved.notes) && saved.notes.length === 81) g.notes = saved.notes.map((n) => (Number(n) & 0x3fe));
  g.mistakes = Math.min(MAX_MISTAKES, Number(saved.mistakes) || 0);
  g.hints = Math.min(MAX_HINTS, Number(saved.hints) || 0);
  g.hinted = Array.isArray(saved.hinted) ? saved.hinted.filter((i) => Number.isInteger(i) && i >= 0 && i < 81) : [];
  if (g.mistakes >= MAX_MISTAKES) g.over = true;
  finishIfDone(g);
  g.history = restoreHistory(g, saved.history);
  return g;
}

/**
 * What the result screen and the board need from a game. `free`: Main Bebas; `streak`: the
 * Cabaran Harian days in a row won before today.
 */
export function summary(g, seconds, { free = false, streak = 0 } = {}) {
  const blanks = g.puzzle.filter((v) => v === 0).length;
  const perfect = g.won && !g.mistakes && !g.hints;
  return {
    level: g.level, won: g.won, mistakes: g.mistakes, hints: g.hints, seconds, blanks, perfect,
    free, streak: free ? 0 : Math.max(0, Math.floor(streak || 0)),
    points: scoreFor({ level: g.level, seconds, mistakes: g.mistakes, hints: g.hints, won: g.won, free, streak }),
  };
}
