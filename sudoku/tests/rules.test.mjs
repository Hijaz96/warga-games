import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, LEVEL_IDS, MAX_MISTAKES, MAX_HINTS, MAX_POINTS, scoreFor, DAILY_LEVELS, dailyLevel, weekday, puzzleNumber,
  dailyPuzzle, newGame, place, toggleNote, erase, undo, hint, hintCell, remaining, editable, isRight, isWrong,
  saveGame, restoreGame, summary, autoNotes, noteClashes, rightPeerMask, HISTORY_KEEP, streakBonus, STREAK_MAX,
} from '../js/rules.js';
import { makePuzzle, PEERS, LEVEL_RULES } from '../js/generator.js';

// The board's limits (README.md, and arked_games in the hub's supabase/arked.sql).
const MAX_PER_SEC = 160;
/** The fastest a solve can be: two taps an empty cell (the cell, then the digit), 0.25 s a tap. */
const TAP_S = 0.25;

const game = (level = 'sederhana', seed = 1) => {
  const p = makePuzzle(seed, level);
  return newGame({ level, puzzle: p.puzzle, solution: p.solution });
};
const firstEmpty = (g) => g.values.findIndex((v) => v === 0);
const wrongDigit = (g, i) => (g.solution[i] % 9) + 1;

// ---------- points ----------

const pts = (o) => scoreFor({ level: 'sederhana', seconds: 0, mistakes: 0, hints: 0, won: true, ...o });

test('points: the base plus a time bonus that halves at par and never runs out', () => {
  const { base, par } = LEVELS.sederhana;
  // No mistake and no hint is Anugerah Dekan (× 1.1); a mistake leaves it out.
  assert.equal(pts({ seconds: 0 }), Math.round(2 * base * 1.1));
  assert.equal(pts({ seconds: par }), Math.round(1.5 * base * 1.1));
  assert.equal(pts({ seconds: 3 * par }), Math.round(1.25 * base * 1.1));
  // Slower is always fewer points, even long past par.
  assert.ok(pts({ seconds: 10 * par }) > pts({ seconds: 20 * par }));
  assert.ok(pts({ seconds: 20 * par }) > base);
  assert.equal(pts({ seconds: par, mistakes: 1 }), Math.round(1.5 * base * 0.8));
  assert.equal(pts({ seconds: par, mistakes: 2, hints: 2 }), Math.round(1.5 * base * 0.6 * 0.7));
  assert.equal(scoreFor({ level: 'pakar', seconds: 10, mistakes: 0, hints: 0, won: false }), 0);
});

test('points: Main Bebas is half; Cabaran Harian adds 5% a day of streak, up to 25%', () => {
  const at = { seconds: 600, mistakes: 1 }; // not perfect, to see these factors alone
  const { base, par } = LEVELS.sederhana;
  const raw = (base + base * par / (par + 600)) * 0.8;
  assert.equal(pts(at), Math.round(raw));
  assert.equal(pts({ ...at, free: true }), Math.round(raw * 0.5));
  assert.equal(pts({ ...at, streak: 2 }), Math.round(raw * 1.1));
  assert.equal(pts({ ...at, streak: 5 }), pts({ ...at, streak: 9 })); // capped at 5 days
  assert.equal(pts({ ...at, free: true, streak: 5 }), pts({ ...at, free: true })); // no streak in Main Bebas
  assert.equal(streakBonus(0), 0);
  assert.equal(streakBonus(3), 0.15);
  assert.equal(streakBonus(12), 0.25);
});

test('points: a harder level earns more a minute at its par, and the most is 4,125', () => {
  const perMinuteAtPar = LEVEL_IDS.map((level) => scoreFor({ level, seconds: LEVELS[level].par, mistakes: 1, hints: 0, won: true }) / (LEVELS[level].par / 60));
  for (let k = 1; k < perMinuteAtPar.length; k++) assert.ok(perMinuteAtPar[k] > perMinuteAtPar[k - 1], `${LEVEL_IDS[k]} earns no more a minute`);
  assert.equal(MAX_POINTS, 4125);
  for (const level of LEVEL_IDS) assert.ok(scoreFor({ level, seconds: 0, mistakes: 0, hints: 0, won: true, streak: STREAK_MAX }) <= MAX_POINTS);
  assert.equal(scoreFor({ level: 'pakar', seconds: 0, mistakes: 0, hints: 0, won: true, streak: STREAK_MAX }), MAX_POINTS);
});

test('points a second: even the fastest possible solve (two taps a cell) stays under the limit', () => {
  const best = { mistakes: 0, won: true, streak: STREAK_MAX }; // perfect, on a full streak
  for (const level of LEVEL_IDS) {
    // The fewest blanks the level can have is where points a blank are highest.
    const fewestBlanks = 81 - LEVEL_RULES[level].givens[1];
    for (let hints = 0; hints <= MAX_HINTS; hints++) {
      // A hint fills a cell with one tap instead of two.
      const seconds = Math.max(1, Math.ceil(TAP_S * (2 * (fewestBlanks - hints) + hints)));
      const points = scoreFor({ ...best, level, seconds, hints });
      assert.ok(points / seconds < MAX_PER_SEC, `${level}, ${hints} hints: ${points} in ${seconds}s`);
    }
  }
  // And with the generator's real puzzles.
  for (const level of LEVEL_IDS) {
    for (let seed = 1; seed <= 30; seed++) {
      const blanks = makePuzzle(seed, level).puzzle.filter((v) => v === 0).length;
      const seconds = Math.ceil(TAP_S * 2 * blanks);
      assert.ok(scoreFor({ ...best, level, seconds, hints: 0 }) / seconds < MAX_PER_SEC);
    }
  }
});

// ---------- the day's puzzle ----------

test('Cabaran Harian: the level follows the weekday; one puzzle a day, numbered from the launch', () => {
  assert.equal(DAILY_LEVELS.length, 7);
  assert.deepEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map(weekday), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(dailyLevel('2026-11-29'), 'pakar'); // Ahad
  assert.equal(dailyLevel('2026-11-30'), 'mudah'); // Isnin
  assert.equal(puzzleNumber('2026-11-28'), 1);
  assert.equal(puzzleNumber('2026-12-10'), 13);
  assert.deepEqual(dailyPuzzle('2026-12-03').puzzle, dailyPuzzle('2026-12-03').puzzle);
  assert.notDeepEqual(dailyPuzzle('2026-12-03').puzzle, dailyPuzzle('2026-12-04').puzzle);
});

// ---------- playing ----------

test('a right number is locked and clears that digit from its peers\' notes', () => {
  const g = game();
  const i = firstEmpty(g);
  const d = g.solution[i];
  const peer = PEERS[i].find((j) => g.values[j] === 0);
  assert.ok(toggleNote(g, peer, d));
  assert.ok(g.notes[peer] & (1 << d));
  const res = place(g, i, d);
  assert.equal(res.right, true);
  assert.ok(isRight(g, i));
  assert.equal(g.notes[peer] & (1 << d), 0);
  assert.equal(editable(g, i), false);
  assert.equal(place(g, i, wrongDigit(g, i)), null); // locked
  assert.equal(erase(g, i), false);
  assert.equal(remaining(g, d), 9 - g.values.filter((v, k) => v === d && isRight(g, k)).length);
});

test('a wrong number shows as wrong and is a mistake; the third ends the game', () => {
  const g = game();
  const cells = g.values.map((v, i) => i).filter((i) => g.values[i] === 0);
  for (let k = 0; k < MAX_MISTAKES; k++) {
    const res = place(g, cells[k], wrongDigit(g, cells[k]));
    assert.equal(res.right, false);
    assert.ok(isWrong(g, cells[k]));
    assert.equal(g.mistakes, k + 1);
    assert.equal(res.lost, k + 1 === MAX_MISTAKES);
  }
  assert.equal(g.over, true);
  assert.equal(g.won, false);
  assert.equal(place(g, cells[5], g.solution[cells[5]]), null);
});

test('a wrong number can be erased or replaced; undo takes back entries but never a mistake', () => {
  const g = game();
  const i = firstEmpty(g);
  place(g, i, wrongDigit(g, i));
  assert.ok(erase(g, i));
  assert.equal(g.values[i], 0);
  assert.equal(undo(g), i);
  assert.ok(isWrong(g, i));
  assert.equal(undo(g), i);
  assert.equal(g.values[i], 0);
  assert.equal(g.mistakes, 1);
});

test('a right number is never undone, and undo never brings back a note it ruled out', () => {
  const g = game();
  const i = firstEmpty(g);
  const d = g.solution[i];
  const peer = PEERS[i].find((j) => g.values[j] === 0);
  toggleNote(g, i, 4); // an entry for i itself: dropped once i is right
  toggleNote(g, peer, d); // a note in a peer that the right number then clears
  place(g, i, d);
  assert.ok(isRight(g, i));
  assert.equal(g.notes[peer] & (1 << d), 0);
  assert.ok(g.history.every((e) => e.cells.every(([j]) => j !== i)));
  // Undoing the peer's note entry restores its notes as before, minus d.
  assert.equal(undo(g), peer);
  assert.equal(g.notes[peer] & (1 << d), 0);
  assert.equal(undo(g), -1); // nothing left: the right number stays
  assert.ok(isRight(g, i));
});

test('auto-notes fill each empty cell with its candidates; one undo takes them all back', () => {
  const g = game('susah');
  const i = firstEmpty(g);
  toggleNote(g, i, 1);
  const before = g.notes.slice();
  const n = autoNotes(g, i);
  assert.ok(n > 0);
  for (let k = 0; k < 81; k++) {
    if (g.values[k]) assert.equal(g.notes[k], 0);
    else {
      assert.equal(g.notes[k], 0x3fe & ~rightPeerMask(g, k));
      assert.ok(g.notes[k] & (1 << g.solution[k])); // the answer is always among them
    }
  }
  assert.equal(autoNotes(g, i), 0); // already complete: nothing to add, no entry
  assert.equal(undo(g), i);
  assert.deepEqual(g.notes, before);
});

test('a note that clashes with a right number nearby is reported', () => {
  const g = game();
  const i = firstEmpty(g);
  const peer = PEERS[i].find((j) => g.values[j] === 0);
  place(g, i, g.solution[i]);
  toggleNote(g, peer, g.solution[i]); // put back after the right number cleared it
  assert.equal(noteClashes(g, peer), 1 << g.solution[i]);
  toggleNote(g, peer, g.solution[peer]); // the peer's own answer never clashes
  assert.equal(noteClashes(g, peer), 1 << g.solution[i]);
});

test('notes only in empty cells; a number clears the cell\'s own notes', () => {
  const g = game();
  const i = firstEmpty(g);
  assert.ok(toggleNote(g, i, 3));
  assert.ok(toggleNote(g, i, 5));
  assert.equal(g.notes[i], (1 << 3) | (1 << 5));
  assert.ok(toggleNote(g, i, 3));
  assert.equal(g.notes[i], 1 << 5);
  const given = g.puzzle.findIndex(Boolean);
  assert.equal(toggleNote(g, given, 1), false);
  place(g, i, g.solution[i]);
  assert.equal(g.notes[i], 0);
});

test('hints: three a game, on the chosen cell or the most useful one; not undone', () => {
  const g = game('susah');
  const i = firstEmpty(g);
  undo(g);
  const h1 = hint(g, i);
  assert.equal(h1.i, i);
  assert.ok(isRight(g, i));
  const auto = hintCell(g);
  assert.ok(editable(g, auto));
  assert.equal(hintCell(g), auto); // the same choice each time
  hint(g);
  hint(g);
  assert.equal(g.hints, MAX_HINTS);
  assert.equal(hint(g), null);
  assert.equal(undo(g), -1);
});

test('a hint keeps the steps before it undoable, except on its own cell', () => {
  const g = game('susah');
  const cells = g.values.map((v, i) => i).filter((i) => g.values[i] === 0);
  const [a, b] = cells.filter((i) => !PEERS[cells[0]].includes(i) || i === cells[0]);
  toggleNote(g, a, 2);
  toggleNote(g, b, 3);
  hint(g, b);
  assert.ok(isRight(g, b));
  assert.equal(undo(g), a); // b's own note step went with the hint
  assert.equal(g.notes[a], 0);
  assert.equal(undo(g), -1);
  assert.ok(isRight(g, b));
});

test('filling every cell right wins, and completed rows, columns and boxes are reported', () => {
  const g = game('mudah', 4);
  let last = null;
  const seen = new Set();
  for (let i = 0; i < 81; i++) {
    if (g.values[i]) continue;
    last = place(g, i, g.solution[i]);
    for (const u of last.units) seen.add(u);
  }
  assert.equal(last.won, true);
  assert.equal(g.won, true);
  assert.equal(g.over, true);
  assert.ok(seen.size > 0 && seen.size <= 27);
  const s = summary(g, 200);
  assert.equal(s.points, scoreFor({ level: 'mudah', seconds: 200, mistakes: 0, hints: 0, won: true }));
  assert.equal(s.perfect, true);
  assert.equal(summary(g, 200, { free: true }).points, scoreFor({ level: 'mudah', seconds: 200, mistakes: 0, hints: 0, won: true, free: true }));
  assert.equal(summary(g, 200, { free: true, streak: 4 }).streak, 0); // no streak in Main Bebas
  assert.equal(summary(g, 200, { streak: 4 }).points, scoreFor({ level: 'mudah', seconds: 200, mistakes: 0, hints: 0, won: true, streak: 4 }));
  assert.equal(s.blanks, g.puzzle.filter((v) => v === 0).length);
});

// ---------- saving ----------

test('a saved game comes back with its numbers, notes, mistakes and hints', () => {
  const made = makePuzzle(9, 'sederhana');
  const g = newGame({ level: 'sederhana', ...made });
  const cells = g.values.map((v, i) => i).filter((i) => g.values[i] === 0);
  place(g, cells[0], g.solution[cells[0]]);
  place(g, cells[1], wrongDigit(g, cells[1]));
  toggleNote(g, cells[2], 4);
  hint(g, cells[3]);
  const saved = JSON.parse(JSON.stringify(saveGame(g)));
  const back = restoreGame({ level: 'sederhana', ...made }, saved, { daily: true, date: '2026-12-01' });
  assert.deepEqual(back.values, g.values);
  assert.deepEqual(back.notes, g.notes);
  assert.equal(back.mistakes, 1);
  assert.equal(back.hints, 1);
  assert.equal(back.daily, true);
});

test('the undo history survives a save, damaged entries dropped, at most HISTORY_KEEP kept', () => {
  const made = makePuzzle(9, 'sederhana');
  const g = newGame({ level: 'sederhana', ...made });
  const cells = g.values.map((v, i) => i).filter((i) => g.values[i] === 0);
  place(g, cells[0], wrongDigit(g, cells[0]));
  toggleNote(g, cells[1], 7);
  const saved = JSON.parse(JSON.stringify(saveGame(g)));
  saved.history.push({ at: 'x', cells: [] }, { at: 3, cells: [[99, 0, 0]] }, null);
  const back = restoreGame({ level: 'sederhana', ...made }, saved);
  assert.equal(back.history.length, 2);
  assert.equal(undo(back), cells[1]);
  assert.equal(back.notes[cells[1]], 0);
  assert.equal(undo(back), cells[0]);
  assert.equal(back.values[cells[0]], 0);
  assert.equal(back.mistakes, 1);
  // A long game keeps only the last HISTORY_KEEP entries.
  for (let k = 0; k < HISTORY_KEEP + 20; k++) toggleNote(g, cells[2], 1 + (k % 9));
  assert.equal(saveGame(g).history.length, HISTORY_KEEP);
});

test('a save from another puzzle (or a damaged one) is not laid over this one', () => {
  const a = makePuzzle(1, 'mudah'), b = makePuzzle(2, 'mudah');
  const g = newGame({ level: 'mudah', ...a });
  const saved = saveGame(g);
  assert.equal(restoreGame({ level: 'mudah', ...b }, saved), null);
  assert.equal(restoreGame({ level: 'mudah', ...a }, { ...saved, values: 'x' }), null);
  assert.equal(restoreGame({ level: 'mudah', ...a }, null), null);
  // A given changed in the save: refused.
  const given = a.puzzle.findIndex(Boolean);
  const vals = [...saved.values];
  vals[given] = String((a.puzzle[given] % 9) + 1);
  assert.equal(restoreGame({ level: 'mudah', ...a }, { ...saved, values: vals.join('') }), null);
});
