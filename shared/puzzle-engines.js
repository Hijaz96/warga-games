// Rules adapted from UiTM PlayZone's 2048, Block and progressive Memory engines.
export function seededRandom(seed) {
  let state = (seed >>> 0) || 0x6d2b79f5;
  const next = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; };
  // Where it has got to: seededRandom(next.state()) carries on with the same numbers.
  next.state = () => state >>> 0;
  return next;
}

// Also reports where each tile went (`moves`: from → to) and which cells hold a merge (`merged`),
// so the page can slide tiles; the board and score are unchanged by that bookkeeping.
export function moveBoard(board, direction) {
  const next = Array(16).fill(0);
  const moves = [], merged = [];
  let score = 0;
  const index = (line, offset) => direction === 'left' ? line * 4 + offset : direction === 'right' ? line * 4 + 3 - offset : direction === 'up' ? offset * 4 + line : (3 - offset) * 4 + line;
  for (let line = 0; line < 4; line++) {
    const tiles = [];
    for (let offset = 0; offset < 4; offset++) { const at = index(line, offset); if (board[at]) tiles.push({ value: board[at], at }); }
    let target = 0;
    for (let i = 0; i < tiles.length; i++, target++) {
      const to = index(line, target);
      if (tiles[i].value === tiles[i + 1]?.value) {
        const value = tiles[i].value * 2;
        next[to] = value; score += value; merged.push(to);
        moves.push({ from: tiles[i].at, to }, { from: tiles[i + 1].at, to });
        i++;
      } else {
        next[to] = tiles[i].value;
        moves.push({ from: tiles[i].at, to });
      }
    }
  }
  return { board: next, score, changed: next.some((value, i) => value !== board[i]), moves, merged };
}
export const canMove = (board) => board.some((value, i) => value === 0 || (i % 4 < 3 && value === board[i + 1]) || (i < 12 && value === board[i + 4]));
function spawn(board, random) {
  const empty = board.flatMap((value, index) => value === 0 ? [index] : []);
  if (!empty.length) return [...board];
  const next = [...board], index = empty[Math.floor(random() * empty.length)];
  next[index] = random() < .9 ? 2 : 4;
  return next;
}
export class Game2048 {
  constructor(seed) { this.random = seededRandom(seed); this.score = 0; this.moves = 0; this.won = false; this.continued = false; this.over = false; this.board = spawn(spawn(Array(16).fill(0), this.random), this.random); }
  move(direction) {
    if (this.over || (this.won && !this.continued) || this.moves >= 10000) return false;
    const result = moveBoard(this.board, direction);
    if (!result.changed) return false;
    this.board = spawn(result.board, this.random); this.score += result.score; this.moves++;
    if (this.board.some(value => value >= 2048)) this.won = true;
    if (!canMove(this.board) || this.moves >= 10000) this.over = true;
    return true;
  }
  /** The game as plain data, to keep between visits (the page saves it after every move). */
  save() { return { board: [...this.board], score: this.score, moves: this.moves, won: this.won, continued: this.continued, over: this.over, rng: this.random.state() }; }
  /** A game from save(): it carries on exactly, the same tiles coming next. Null if the data won't do. */
  static restore(data) {
    if (!data || !Array.isArray(data.board) || data.board.length !== 16 || !data.board.every((v) => Number.isInteger(v) && v >= 0)) return null;
    if (!Number.isInteger(data.score) || data.score < 0 || !Number.isInteger(data.moves) || data.moves < 0 || !Number.isInteger(data.rng)) return null;
    const game = new Game2048(1);
    Object.assign(game, { board: [...data.board], score: data.score, moves: data.moves, won: !!data.won, continued: !!data.continued, over: !!data.over, random: seededRandom(data.rng) });
    return game;
  }
}

export const shapes = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]],
];
export class BlockGame {
  constructor(seed) { this.random = seededRandom(seed); this.board = Array(64).fill(0); this.score = 0; this.lines = 0; this.streak = 0; this.over = false; this.placements = 0; this.refill(); }
  refill() { this.tray = Array.from({ length: 3 }, () => shapes[Math.floor(this.random() * shapes.length)].map(cell => [...cell])); }
  fits(shape, row, column) { return Boolean(shape?.length && Number.isInteger(row) && Number.isInteger(column) && shape.every(([x, y]) => row + y >= 0 && row + y < 8 && column + x >= 0 && column + x < 8 && !this.board[(row + y) * 8 + column + x])); }
  fitsAnywhere(shape) { return Boolean(shape) && Array.from({ length: 64 }, (_, i) => i).some(i => this.fits(shape, Math.floor(i / 8), i % 8)); }
  canContinue() { return this.tray.some(shape => this.fitsAnywhere(shape)); }
  place(piece, row, column) {
    const shape = this.tray[piece];
    if (this.over || !this.fits(shape, row, column)) return false;
    const placed = shape.map(([x, y]) => (row + y) * 8 + column + x);
    for (const i of placed) this.board[i] = 1;
    this.score += shape.length; this.tray[piece] = undefined; this.placements++;
    const rows = Array.from({ length: 8 }, (_, r) => r).filter(r => this.board.slice(r * 8, r * 8 + 8).every(Boolean));
    const columns = Array.from({ length: 8 }, (_, c) => c).filter(c => Array.from({ length: 8 }, (_, r) => this.board[r * 8 + c]).every(Boolean));
    const lines = rows.length + columns.length;
    // 10 a line, +10 for each extra line cleared at once, and a streak bonus for clearing on
    // consecutive placements: +5 per earlier clear in the streak, at most +50.
    const linePoints = lines * 10, multiBonus = Math.max(0, lines - 1) * 10, streakBonus = lines ? Math.min(50, this.streak * 5) : 0;
    this.streak = lines ? this.streak + 1 : 0;
    this.lines += lines; this.score += linePoints + multiBonus + streakBonus;
    const cleared = this.board.flatMap((_, i) => rows.includes(Math.floor(i / 8)) || columns.includes(i % 8) ? [i] : []);
    // What this placement did, so the page can animate it; the rules above don't depend on it.
    this.lastMove = { placed, rows, columns, cleared, streak: this.streak, bonus: multiBonus + streakBonus, points: shape.length + linePoints + multiBonus + streakBonus };
    for (const i of cleared) this.board[i] = 0;
    if (this.tray.every(item => !item)) this.refill();
    if (!this.canContinue() || this.placements >= 10000) this.over = true;
    return true;
  }
  /** The game as plain data, to keep between visits (the page saves it after every placement). */
  save() {
    return { board: [...this.board], tray: this.tray.map(shape => shape ? shape.map(cell => [...cell]) : null), score: this.score, lines: this.lines, streak: this.streak, placements: this.placements, over: this.over, rng: this.random.state() };
  }
  /** A game from save(): it carries on exactly, the same pieces coming next. Null if the data won't do. */
  static restore(data) {
    const count = (v) => Number.isInteger(v) && v >= 0;
    if (!data || !Array.isArray(data.board) || data.board.length !== 64 || !data.board.every(v => v === 0 || v === 1)) return null;
    if (!Array.isArray(data.tray) || data.tray.length !== 3 || !Number.isInteger(data.rng)) return null;
    // Each piece in the tray must be one of the game's shapes (or used up).
    const known = new Set(shapes.map(shape => JSON.stringify(shape)));
    if (!data.tray.every(shape => shape === null || known.has(JSON.stringify(shape)))) return null;
    if (![data.score, data.lines, data.streak, data.placements].every(count)) return null;
    const game = new BlockGame(1);
    Object.assign(game, {
      board: [...data.board], tray: data.tray.map(shape => shape ? shape.map(cell => [...cell]) : undefined),
      score: data.score, lines: data.lines, streak: data.streak, placements: data.placements, over: !!data.over, random: seededRandom(data.rng),
    });
    return game;
  }
}

// Memori: 4 pairs at level 1, one more a level up to 12 (24 cards) at level 9. The time for a
// level: 8 s a pair, 2 s less every 4 levels, to 92 s at level 9; then 3 s less each level, down
// to 20 s, so even a strong player runs out of time in the end. A pair is 100, a miss −15 (a
// level's pairs and misses never below 0), and clearing a level +5 for each second left. The
// game ends after MEMORY_LAST_LEVEL, which bounds a round to MEMORY_MAX_POINTS (arked.sql).
export const MEMORY_LAST_LEVEL = 40;
export const PAIR_POINTS = 100;
export const MISS_POINTS = 15;
export const SECOND_POINTS = 5;
export const pairsForLevel = (level) => Math.min(12, level + 3);
export const limitForLevel = (level) => (level <= 9 ? pairsForLevel(level) * 8 - Math.floor((level - 1) / 4) * 2 : Math.max(20, 92 - (level - 9) * 3)) * 1000;
/** Every level cleared at once, with no miss: all the pairs, and every second of every limit. */
export const MEMORY_MAX_POINTS = Array.from({ length: MEMORY_LAST_LEVEL }, (_, i) => pairsForLevel(i + 1) * PAIR_POINTS + (limitForLevel(i + 1) / 1000) * SECOND_POINTS).reduce((a, b) => a + b, 0);
export class MemoryGame {
  constructor(seed) { this.seed = seed; this.level = 1; this.score = 0; this.completedScore = 0; this.highestCompleted = 0; this.totalMoves = 0; this.over = false; this.won = false; this.enterLevel(); }
  enterLevel() {
    const pairs = pairsForLevel(this.level), random = seededRandom((this.seed + this.level) >>> 0);
    this.deck = Array.from({ length: pairs * 2 }, (_, i) => i % pairs);
    for (let i = this.deck.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; }
    this.matched = Array(this.deck.length).fill(false); this.revealed = []; this.moves = 0; this.pairs = 0; this.timeLeft = limitForLevel(this.level);
  }
  flip(index) {
    if (this.over || !Number.isInteger(index) || index < 0 || index >= this.deck.length || this.revealed.length === 2 || this.matched[index] || this.revealed.includes(index)) return false;
    this.revealed.push(index);
    if (this.revealed.length === 2) {
      this.moves++; this.totalMoves++;
      const [a, b] = this.revealed;
      if (this.deck[a] === this.deck[b]) { this.matched[a] = this.matched[b] = true; this.revealed = []; this.pairs++; }
      this.score = this.completedScore + Math.max(0, this.pairs * PAIR_POINTS - Math.max(0, this.moves - this.pairs) * MISS_POINTS);
      if (this.pairs === pairsForLevel(this.level)) {
        // Cleared: +5 for each second left (as the timer shows it), then the next level, or the end after the last.
        this.highestCompleted = this.level; this.timeBonus = Math.ceil(Math.max(0, this.timeLeft) / 1000) * SECOND_POINTS;
        this.completedScore = this.score + this.timeBonus; this.score = this.completedScore;
        if (this.level >= MEMORY_LAST_LEVEL) { this.over = true; this.won = true; } else { this.level++; this.enterLevel(); }
      }
    }
    return true;
  }
  settle() { if (this.revealed.length === 2) this.revealed = []; }
}
