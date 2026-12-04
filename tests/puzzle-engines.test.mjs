import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game2048, BlockGame, MemoryGame, moveBoard, canMove, shapes, limitForLevel, pairsForLevel, MEMORY_LAST_LEVEL, MEMORY_MAX_POINTS, PAIR_POINTS, SECOND_POINTS } from '../shared/puzzle-engines.js';

test('2048 merges equal tiles once and accumulates points', () => {
  const result = moveBoard([2, 2, 2, 2, ...Array(12).fill(0)], 'left');
  assert.deepEqual(result.board.slice(0, 4), [4, 4, 0, 0]);
  assert.equal(result.score, 8);
  const game = new Game2048(42);
  assert.equal(game.board.filter(Boolean).length, 2);
});

test('2048 saved and restored carries on exactly, the same tiles coming next', () => {
  const play = (game, n) => { const dirs = ['left', 'down', 'right', 'up']; for (let k = 0; k < n && !game.over; k++) dirs.some((d) => game.move(d)); };
  const a = new Game2048(7);
  play(a, 40);
  const saved = JSON.parse(JSON.stringify(a.save()));
  const b = Game2048.restore(saved);
  assert.deepEqual(b.save(), a.save());
  play(a, 60);
  play(b, 60);
  assert.deepEqual(b.save(), a.save());
  for (const bad of [null, {}, { ...saved, board: [1, 2] }, { ...saved, score: -1 }, { ...saved, rng: 'x' }]) assert.equal(Game2048.restore(bad), null);
});

test('Susun Blok saved and restored carries on exactly, the same pieces coming next', () => {
  const play = (game, n) => {
    for (let k = 0; k < n && !game.over; k++) {
      let done = false;
      for (let p = 0; p < 3 && !done; p++) for (let i = 0; i < 64 && !done; i++) done = game.place(p, Math.floor(i / 8), i % 8);
    }
  };
  const a = new BlockGame(11);
  play(a, 25);
  a.tray[1] = undefined; // a used piece, as the page leaves it
  const saved = JSON.parse(JSON.stringify(a.save()));
  const b = BlockGame.restore(saved);
  assert.deepEqual(b.save(), a.save());
  play(a, 80);
  play(b, 80);
  assert.deepEqual(b.save(), a.save());
  for (const bad of [null, {}, { ...saved, board: [1] }, { ...saved, tray: [[[9, 9]], null, null] }, { ...saved, score: -5 }]) assert.equal(BlockGame.restore(bad), null);
});

test('block game places a piece, clears a line and rejects overlap', () => {
  const game = new BlockGame(1);
  game.board.fill(0);
  game.board.splice(0, 7, ...Array(7).fill(1));
  game.tray = [[[0, 0]], undefined, undefined];
  assert.equal(game.place(0, 0, 7), true);
  assert.equal(game.lines, 1);
  assert.equal(game.score, 11);
  assert.equal(game.board.slice(0, 8).every(value => value === 0), true);
});

test('memory game matches pairs and advances after a full deck', () => {
  const game = new MemoryGame(1);
  for (let value = 0; value < 4; value++) {
    const cells = game.deck.flatMap((card, i) => card === value ? [i] : []);
    assert.equal(game.flip(cells[0]), true);
    assert.equal(game.flip(cells[1]), true);
  }
  assert.equal(game.highestCompleted, 1);
  assert.equal(game.level, 2);
  assert.equal(game.score, 400 + 32 * 5); // the pairs, and 32 s left
});

// The hub's arked_record limits (docs/arcade-integration.md) rest on these per-action bounds.
test('2048 ends when no tile can move, and a greedy player averages well under 50 points a move', () => {
  assert.equal(canMove([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]), false);
  assert.equal(canMove([2, 2, 4, 8, ...Array(12).fill(16).map((v, i) => v * 2 ** (i % 4) + i * 1024)]), true);
  for (let seed = 1; seed <= 20; seed++) {
    const game = new Game2048(seed);
    while (!game.over) {
      if (game.won) game.continued = true;
      const best = ['left', 'down', 'right', 'up']
        .map(direction => ({ direction, ...moveBoard(game.board, direction) }))
        .filter(option => option.changed)
        .sort((a, b) => b.score - a.score)[0];
      if (!best) break;
      game.move(best.direction);
    }
    assert.ok(game.score / game.moves < 50, `seed ${seed}: ${game.score} in ${game.moves} moves`);
  }
});

test('a five-line clear scores the cells, the lines and the multi-line bonus, and a full board ends the game', () => {
  // Full lines clear at once, so a placement can only complete lines through its own cells.
  // The T piece spans 3 columns and 2 rows: 4 cells + 5 lines × 10 + 4 extra lines × 10 = 94.
  const tee = shapes.find(shape => shape.length === 4 && new Set(shape.map(([x]) => x)).size === 3);
  const game = new BlockGame(1);
  game.board.fill(0);
  for (let i = 0; i < 64; i++) if (Math.floor(i / 8) < 2 || i % 8 < 3) game.board[i] = 1;
  for (const [x, y] of tee) game.board[y * 8 + x] = 0;
  game.tray = [tee, undefined, undefined];
  assert.equal(game.place(0, 0, 0), true);
  assert.equal(game.lines, 5);
  assert.equal(game.score, 94);
  const full = new BlockGame(2);
  full.board.fill(1);
  assert.equal(full.canContinue(), false);
  assert.equal(full.fitsAnywhere([[0, 0]]), false);
});

test('clearing on consecutive placements adds a streak bonus of 5 per earlier clear, up to 50', () => {
  const game = new BlockGame(3);
  const clearRow = () => {
    game.board.fill(0);
    game.board.splice(0, 7, ...Array(7).fill(1));
    game.tray = [[[0, 0]], [[0, 0]], [[0, 0]]];
    game.place(0, 0, 7);
    return game.lastMove;
  };
  assert.deepEqual([clearRow(), clearRow(), clearRow()].map(m => [m.streak, m.points]), [[1, 11], [2, 16], [3, 21]]);
  for (let i = 0; i < 12; i++) clearRow();
  assert.equal(clearRow().points, 1 + 10 + 50);
  game.board.fill(0); game.tray = [[[0, 0]], [[0, 0]], [[0, 0]]];
  game.place(0, 4, 4);
  assert.equal(game.streak, 0, 'a placement without a clear ends the streak');
});

test('a greedy block player averages well under 20 points a placement', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const game = new BlockGame(seed);
    while (!game.over && game.placements < 400) {
      let pick = null, best = -1;
      for (let p = 0; p < 3; p++) for (let i = 0; i < 64; i++) {
        if (!game.fits(game.tray[p], Math.floor(i / 8), i % 8)) continue;
        // Score this placement on a copy of the board (cells + full lines through it).
        const board = game.board.slice(), cells = game.tray[p].map(([x, y]) => (Math.floor(i / 8) + y) * 8 + i % 8 + x);
        for (const c of cells) board[c] = 1;
        const lines = [0, 1, 2, 3, 4, 5, 6, 7].filter(r => board.slice(r * 8, r * 8 + 8).every(Boolean)).length
          + [0, 1, 2, 3, 4, 5, 6, 7].filter(c => [0, 1, 2, 3, 4, 5, 6, 7].every(r => board[r * 8 + c])).length;
        if (cells.length + lines * 20 > best) { best = cells.length + lines * 20; pick = [p, i]; }
      }
      if (!pick) break;
      game.place(pick[0], Math.floor(pick[1] / 8), pick[1] % 8);
    }
    assert.ok(game.score / game.placements < 20, `seed ${seed}: ${game.score} in ${game.placements} placements`);
  }
});

test('memory penalises misses, and clearing a level pays 5 a second left', () => {
  const game = new MemoryGame(7);
  const pair = value => game.deck.flatMap((card, i) => card === value ? [i] : []);
  const [a] = pair(0), [b] = pair(1);
  game.flip(a); game.flip(b); game.settle();
  const [c, d] = pair(0);
  game.flip(c); game.flip(d);
  assert.equal(game.score, 100 - 15);
  const perfect = new MemoryGame(3);
  perfect.timeLeft = 20400; // 21 s on the timer
  for (let value = 0; value < 4; value++) for (const i of perfect.deck.flatMap((card, j) => card === value ? [j] : [])) perfect.flip(i);
  assert.equal(perfect.score, 400 + 21 * 5);
});

test('memory: the time per level shrinks after level 9, down to 20 s', () => {
  assert.deepEqual([1, 5, 9, 10, 11, 20, 33, 40].map((l) => limitForLevel(l) / 1000), [32, 62, 92, 89, 86, 59, 20, 20]);
  for (let l = 10; l <= MEMORY_LAST_LEVEL; l++) assert.ok(limitForLevel(l) <= limitForLevel(l - 1));
});

// arked.sql: Memori 55,000 points a round, 600 a second.
test('memory ends after the last level, and a round never scores more than MEMORY_MAX_POINTS', () => {
  const game = new MemoryGame(11);
  while (!game.over) {
    // Every level perfect, with its whole time left: the most a round can score.
    const level = game.level;
    for (let value = 0; value < pairsForLevel(level); value++) for (const i of game.deck.flatMap((card, j) => card === value ? [j] : [])) game.flip(i);
  }
  assert.equal(game.won, true);
  assert.equal(game.highestCompleted, MEMORY_LAST_LEVEL);
  assert.equal(game.flip(0), false);
  assert.equal(game.score, MEMORY_MAX_POINTS);
  assert.ok(MEMORY_MAX_POINTS <= 55000);
  // The fastest first level: 8 taps, at least a second; a level later pays less a second.
  assert.ok(pairsForLevel(1) * PAIR_POINTS + (limitForLevel(1) / 1000) * SECOND_POINTS <= 600);
});

test('2048 moves report where each tile slid and which cells merged', () => {
  const result = moveBoard([2, 2, 0, 4, ...Array(12).fill(0)], 'left');
  assert.deepEqual(result.board.slice(0, 4), [4, 4, 0, 0]);
  assert.deepEqual(result.moves, [{ from: 0, to: 0 }, { from: 1, to: 0 }, { from: 3, to: 1 }]);
  assert.deepEqual(result.merged, [0]);
  const down = moveBoard([2, ...Array(11).fill(0), 2, 0, 0, 0], 'down');
  assert.deepEqual(down.moves, [{ from: 12, to: 12 }, { from: 0, to: 12 }]);
  assert.deepEqual(down.merged, [12]);
});

test('a block placement reports the cells it placed and the lines it cleared', () => {
  const game = new BlockGame(1);
  game.board.fill(0);
  game.board.splice(0, 7, ...Array(7).fill(1));
  game.tray = [[[0, 0]], undefined, undefined];
  game.place(0, 0, 7);
  assert.deepEqual(game.lastMove.placed, [7]);
  assert.deepEqual(game.lastMove.rows, [0]);
  assert.deepEqual(game.lastMove.columns, []);
  assert.deepEqual(game.lastMove.cleared, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(game.lastMove.points, 11);
});
