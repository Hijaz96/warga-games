// Guru Vokal's rules: the bird, the gates and the notes of one run, stepped at a fixed 120 Hz.
// The voice alone flies it: the note sung sets where the bird wants to be (low note low, high
// note high) and it swoops there; silent, it sinks.
// Three hearts a run; a gate hit costs one. Pure, so tests/rules.test.mjs runs every level with a
// made-up singer who is late and a little off, as people are.
import { GATE_W, gapAt, lineY } from './levels.js';

export const BIRD_R = 0.034;
export const NOTE_R = 0.03;
export const HEARTS = 3;
export const STEP = 1 / 120;
/**
 * Points, at level 1: a gate passed, a note caught, a heart kept at the finish. A gate inside a
 * corridor (its gates stand close, one held note) pays nothing more: the corridor's first gate does.
 */
export const POINTS = { gate: 5, note: 10, heart: 50 };
/**
 * What a level's points are worth: ×1 at level 1, up to ×1.5 at level 15 (Cabaran Harian as level
 * 10). Harder levels pay more a minute, so replaying an easy one isn't the way up the board.
 */
export const DAILY_AS = 10;
export const levelX = (lv) => 1 + ((lv.daily ? DAILY_AS : lv.n) - 1) / 28;
/** Each item's points at this level, whole numbers. */
export const worthOf = (lv) => {
  const x = levelX(lv);
  return { gate: Math.round(POINTS.gate * x), note: Math.round(POINTS.note * x), heart: Math.round(POINTS.heart * x) };
};
/** How long the course takes, in seconds. */
export const courseSeconds = (course) => course.finish / course.speed;
/**
 * The finish: 3 points a second of the course, × the level's worth. By length, not by level
 * alone, so a short course isn't worth as much as a long one.
 */
export const clearBonus = (lv, course) => Math.round(3 * courseSeconds(course) * levelX(lv));
/** The most a round can be worth (the board's limit): level 15's best is about 1,510. */
export const MAX_POINTS = 1600;

// The bird: a spring towards the sung height (it settles in about half a second); silent, it
// sinks, gently. Speeds are capped.
const SPRING = 70;
const DAMP = 15;
const VMAX = 1.8;
const GRAVITY = 2.0;
const DRAG = 2.2;
/** After a hit the bird is safe this long (it flashes). */
export const SAFE = 1.2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Where a sung note puts the bird: the player's low note (range.lo, MIDI) at 0.1 of the height,
 * the high note (range.hi) at 0.9, in semitones between.
 */
export const noteToY = (midi, range) => clamp(0.1 + (0.8 * (midi - range.lo)) / Math.max(1, range.hi - range.lo), 0.02, 0.98);
/**
 * Ranges (MIDI notes) for players who'd rather not calibrate. Suara biasa, the default: D3–E4
 * (147–330 Hz), so the course's gaps ask for about F3 to D4, comfortable for most men's and most
 * women's voices. Suara rendah suits deep voices, Suara tinggi high ones and children.
 */
export const VOICE_PRESETS = {
  biasa: { lo: 50, hi: 64 },
  rendah: { lo: 45, hi: 59 },
  tinggi: { lo: 55, hi: 69 },
};
export const DEFAULT_RANGE = VOICE_PRESETS.biasa;

/** And the other way: the note that holds the bird at y. */
export const yToNote = (y, range) => range.lo + ((y - 0.1) / 0.8) * (range.hi - range.lo);

export function newRun(level, course) {
  return {
    level, course, t: 0, x: 0, y: 0.5, vy: 0, acc: 0,
    hearts: HEARTS, safe: 0, hits: 0, points: 0, gates: 0, notes: 0, worth: worthOf(level),
    taken: new Uint8Array(course.notes.length), passed: 0, nextNote: 0,
    over: false, cleared: false,
  };
}

/** Whether a bird at (x, y) hits gate g (its gap where it is at time t). */
export function hitsGate(x, y, g, t, r = BIRD_R) {
  const x0 = g.x - GATE_W / 2, x1 = g.x + GATE_W / 2;
  const cx = clamp(x, x0, x1);
  if (Math.abs(cx - x) > r) return false;
  const c = gapAt(g, t), lo = c - g.gap / 2, hi = c + g.gap / 2;
  if (y <= lo || y >= hi) return true;
  const dLo = Math.hypot(x - cx, y - lo), dHi = Math.hypot(x - cx, y - hi);
  return dLo < r || dHi < r;
}

function tick(r, input, events) {
  r.t += STEP;
  r.x += r.course.speed * STEP;
  let a;
  if (input.voiced) a = SPRING * (input.target - r.y) - DAMP * r.vy;
  else a = -GRAVITY - DRAG * r.vy;
  r.vy = clamp(r.vy + a * STEP, -VMAX, VMAX);
  r.y += r.vy * STEP;
  if (r.y < BIRD_R) { r.y = BIRD_R; r.vy = Math.max(0, r.vy); }
  if (r.y > 1 - BIRD_R) { r.y = 1 - BIRD_R; r.vy = Math.min(0, r.vy); }
  r.safe = Math.max(0, r.safe - STEP);
  // Gates: passed, or hit.
  const { gates, notes } = r.course;
  for (let i = r.passed; i < gates.length; i++) {
    const g = gates[i];
    if (g.x - GATE_W / 2 - BIRD_R > r.x) break;
    if (r.x - BIRD_R > g.x + GATE_W / 2) {
      r.passed = i + 1;
      r.gates++;
      if (!g.tunnel) r.points += r.worth.gate;
      events.push({ type: 'pass', i });
      continue;
    }
    if (r.safe <= 0 && hitsGate(r.x, r.y, g, r.t)) {
      r.hearts--;
      r.hits++;
      r.safe = SAFE;
      events.push({ type: 'hit', i, hearts: r.hearts, x: r.x, y: r.y });
      if (r.hearts <= 0) {
        r.over = true;
        events.push({ type: 'fail' });
        return;
      }
    }
  }
  // Notes within reach.
  while (r.nextNote < notes.length && notes[r.nextNote].x < r.x - 0.12) r.nextNote++;
  for (let i = r.nextNote; i < notes.length && notes[i].x < r.x + 0.12; i++) {
    if (r.taken[i]) continue;
    const n = notes[i];
    if (Math.hypot(n.x - r.x, n.y - r.y) < BIRD_R + NOTE_R + 0.012) {
      r.taken[i] = 1;
      r.notes++;
      r.points += r.worth.note;
      events.push({ type: 'note', i, rung: n.rung, x: n.x, y: n.y });
    }
  }
  if (r.x >= r.course.finish) {
    r.over = true;
    r.cleared = true;
    const bonus = clearBonus(r.level, r.course) + r.hearts * r.worth.heart;
    r.points += bonus;
    events.push({ type: 'clear', bonus });
  }
}

/**
 * Runs `dt` seconds with this input: { voiced, target (the sung height) }. Returns what happened,
 * in order.
 */
export function advance(r, dt, input, events = []) {
  r.acc += dt;
  while (r.acc >= STEP && !r.over) {
    r.acc -= STEP;
    tick(r, input, events);
  }
  return events;
}

/**
 * The countdown: the bird answers the voice on the spot, so the player can find their
 * note before the course moves. Nothing else happens.
 */
export function hover(r, dt, input) {
  const keep = { x: r.x, t: r.t, over: r.over };
  const ghost = { ...r, course: { ...r.course, speed: 0, gates: [], notes: [], finish: Infinity } };
  advance(ghost, dt, input, []);
  r.y = ghost.y;
  r.vy = ghost.vy;
  r.acc = ghost.acc;
  Object.assign(r, keep);
}

/** 1 star to finish; 2 with 70% of the notes; 3 with 90% and no gate hit. */
export function starsFor(r) {
  if (!r.cleared) return 0;
  const share = r.notes / Math.max(1, r.course.notes.length);
  if (share >= 0.9 && r.hits === 0) return 3;
  return share >= 0.7 ? 2 : 1;
}

/** Everything a level could be worth: every gate and note, the finish and all hearts kept. */
export function maxPoints(lv, course) {
  const w = worthOf(lv);
  const gates = course.gates.filter((g) => !g.tunnel).length;
  return gates * w.gate + course.notes.length * w.note + clearBonus(lv, course) + HEARTS * w.heart;
}

// ---------- a made-up singer (tests, and ?debug=auto) ----------

function gauss(rng) {
  const u = Math.max(1e-9, rng()), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * A singer who follows the line: aims `lead` seconds ahead, is heard `lag` seconds late, and is
 * off by `wobble` (of the height, about a third of a semitone for 0.02) with a slow drift. Returns
 * (run) → input.
 */
export function createSinger({ lag = 0.2, lead = 0.18, wobble = 0.02, rng = Math.random } = {}) {
  const heard = [];
  let drift = 0;
  return (r) => {
    drift = drift * 0.97 + gauss(rng) * wobble * 0.25;
    const want = lineY(r.course, r.x + r.course.speed * lead) + drift + gauss(rng) * wobble * 0.3;
    heard.push({ t: r.t, y: want });
    while (heard.length > 1 && heard[1].t <= r.t - lag) heard.shift();
    return { voiced: true, target: heard[0].y };
  };
}
