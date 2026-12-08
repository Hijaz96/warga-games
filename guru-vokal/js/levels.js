// Guru Vokal's stages and levels, and the course each one makes: where the gates stand, how high
// their gaps are (as rungs of a scale, do to do'), which ones bob, and where the notes float.
// A level always makes the same course (seeded by its id), so it can be learnt; Cabaran Harian
// makes one from the day. Pure, so tests/levels.test.mjs checks every course can be sung through.
import { mulberry32, hashString } from '../../shared/rng.js';

/**
 * The five stages, each a place on campus (or in Arked Warga) at its own time of day, with its own
 * obstacles. js/render.js paints them; the names show on the map and the intro card.
 */
export const STAGES = [
  { id: 'gerbang', name: 'Pintu Gerbang', place: 'UiTM Shah Alam, pagi', gate: 'Tiang bendera' },
  { id: 'ptar', name: 'Perpustakaan', place: 'PTAR, petang', gate: 'Timbunan buku' },
  { id: 'dewan', name: 'Dewan Agung', place: 'Konsert senja', gate: 'Pembesar suara' },
  { id: 'arked', name: 'Arked Warga', place: 'Malam neon', gate: 'Mesin arked' },
  { id: 'konvo', name: 'Konvokesyen', place: 'Malam bunga api', gate: 'Skrol ijazah' },
];

/** The scale's rungs: do re mi fa so la ti do', bottom to top. */
export const SOLFA = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti', "do'"];
export const RUNGS = 8;

/**
 * The levels, three a stage, harder as they go: the gap (its full height, of a play area 1 high)
 * narrows, the course speeds up (units a second), the gates come closer and move further between
 * them (`jump`, in rungs), and some bob up and down (`move`: the share that bob, `amp` how far).
 * pattern: the tune the gaps follow (see PATTERNS). tip: a line from the vocal teacher.
 */
export const LEVELS = [
  { stage: 'gerbang', name: 'Do Re Mi', pattern: 'naik', gates: 10, gap: 0.4, speed: 0.24, spacing: 1.0, jump: 1, tip: 'Nyanyi atau dengung "ooo". Lagi tinggi suara, lagi tinggi burung terbang.' },
  { stage: 'gerbang', name: 'Naik Turun', pattern: 'tangga', gates: 14, gap: 0.39, speed: 0.26, spacing: 0.95, jump: 1, tip: 'Naik tangga nada, kemudian turun semula. Perlahan-lahan.' },
  { stage: 'gerbang', name: 'Lompat Kecil', pattern: 'terts', gates: 14, gap: 0.38, speed: 0.27, spacing: 0.95, jump: 2, tip: 'Lompat dua anak tangga: do, mi, so.' },
  { stage: 'ptar', name: 'Arpeggio', pattern: 'arpeggio', gates: 16, gap: 0.37, speed: 0.29, spacing: 0.92, jump: 3, tip: 'Do, mi, so, do tinggi! Bunyi yang jelas lebih mudah dikesan.' },
  { stage: 'ptar', name: 'Tahan Nada', pattern: 'tahan', gates: 18, gap: 0.36, speed: 0.3, spacing: 0.92, jump: 2, tip: 'Lorong panjang: tahan satu nada dengan stabil.' },
  { stage: 'ptar', name: 'Rak Buku', pattern: 'rawak', gates: 18, gap: 0.35, speed: 0.31, spacing: 0.9, jump: 3, tip: 'Rak tidak sama tinggi. Tarik nafas di celah-celah rak.' },
  { stage: 'dewan', name: 'Gelombang', pattern: 'gelombang', gates: 18, gap: 0.34, speed: 0.32, spacing: 0.88, jump: 2, move: 0.3, amp: 0.05, tip: 'Alun suara naik dan turun seperti ombak.' },
  { stage: 'dewan', name: 'Lompat Jauh', pattern: 'kelima', gates: 18, gap: 0.34, speed: 0.33, spacing: 0.9, jump: 4, tip: 'Lompatan besar: dari do terus ke so.' },
  { stage: 'dewan', name: 'Konsert Senja', pattern: 'campur', gates: 20, gap: 0.33, speed: 0.34, spacing: 0.86, jump: 3, move: 0.3, amp: 0.06, tip: 'Penonton menunggu. Semua yang anda belajar, sekali gus.' },
  { stage: 'arked', name: 'Neon', pattern: 'rawak', gates: 20, gap: 0.32, speed: 0.36, spacing: 0.85, jump: 4, move: 0.5, amp: 0.06, tip: 'Mesin arked bergerak. Ikut rentaknya.' },
  { stage: 'arked', name: 'Kombo', pattern: 'kombo', gates: 22, gap: 0.31, speed: 0.37, spacing: 0.84, jump: 3, tip: 'Lorong dan lompatan silih berganti.' },
  { stage: 'arked', name: 'Bos Arked', pattern: 'campur', gates: 22, gap: 0.3, speed: 0.38, spacing: 0.82, jump: 4, move: 0.5, amp: 0.07, tip: 'Bos terakhir arked. Jangan putus nafas!' },
  { stage: 'konvo', name: 'Skrol Ijazah', pattern: 'arpeggio', gates: 22, gap: 0.29, speed: 0.4, spacing: 0.82, jump: 4, move: 0.3, amp: 0.05, tip: 'Hari graduasi! Arpeggio pantas.' },
  { stage: 'konvo', name: 'Oktaf', pattern: 'oktaf', gates: 24, gap: 0.29, speed: 0.41, spacing: 0.84, jump: 7, move: 0.3, amp: 0.05, tip: 'Dari do rendah ke do tinggi: satu oktaf penuh.' },
  { stage: 'konvo', name: 'Guru Vokal', pattern: 'campur', gates: 28, gap: 0.27, speed: 0.43, spacing: 0.8, jump: 5, move: 0.5, amp: 0.07, tip: 'Ujian akhir. Tamatkan ini dan anda Guru Vokal!' },
].map((lv, i) => ({ move: 0, amp: 0, ...lv, n: i + 1, id: `l${i + 1}` }));

export const levelByN = (n) => LEVELS[Math.max(1, Math.min(LEVELS.length, n)) - 1];
export const stageOf = (lv) => STAGES.find((s) => s.id === lv.stage);

// ---------- the play area (shared with js/rules.js) ----------

/** The play area is 1 high; gaps keep clear of the floor and the ceiling (so silence won't do). */
export const FLOOR_CLEAR = 0.14;
export const CEIL_CLEAR = 0.06;
export const GATE_W = 0.13;
/** The course starts a little before the first gate, and ends a little after the last. */
export const LEAD_IN = 1.45;
export const RUN_OUT = 0.9;
/** A gate in a corridor (pattern 'tahan') stands this close to the one before. */
export const TUNNEL = 0.36;

/** The height of rung k for a gap `gap` high: do near the floor, do' near the ceiling. */
export function rungY(k, gap) {
  const lo = FLOOR_CLEAR + gap / 2 + 0.02, hi = 1 - CEIL_CLEAR - gap / 2 - 0.02;
  return lo + ((hi - lo) * k) / (RUNGS - 1);
}

// ---------- the tunes ----------

const clampRung = (k) => Math.max(0, Math.min(RUNGS - 1, k));

/** Each pattern: (i, rng, prev) → { rung, tunnel? } for gate i. */
const PATTERNS = {
  // Up the scale, then holding the top.
  naik: (i) => ({ rung: Math.min(RUNGS - 1, Math.floor(i * 0.9)) }),
  // Up and back down.
  tangga: (i) => { const p = i % 14; return { rung: p < 8 ? p : 14 - p }; },
  // In thirds: do mi so mi do mi so ti so mi …
  terts: (i) => ({ rung: [0, 2, 4, 2, 0, 2, 4, 6, 4, 2, 4, 6, 7, 5][i % 14] }),
  // Do mi so do' so mi do, and from re.
  arpeggio: (i) => ({ rung: [0, 2, 4, 7, 4, 2, 1, 3, 5, 7, 5, 3][i % 12] }),
  // Corridors of the same rung, then a step to the next.
  tahan: (i) => { const block = Math.floor(i / 4); return { rung: [1, 4, 2, 6, 3, 5][block % 6], tunnel: i % 4 !== 0 }; },
  // A wave.
  gelombang: (i) => ({ rung: Math.round(3.5 + 3.4 * Math.sin(i * 0.75)) }),
  // Fifths: do so re la mi ti …
  kelima: (i) => ({ rung: [0, 4, 1, 5, 2, 6, 3, 7, 3, 6, 2, 5][i % 12] }),
  // Octaves with a rest between.
  oktaf: (i) => ({ rung: [0, 7, 3, 0, 7, 4, 7, 0, 2, 7][i % 10] }),
  // A random walk.
  rawak: null,
  // Corridors and leaps by turns.
  kombo: null,
  // A bit of everything.
  campur: null,
};

/**
 * The course of a level: { gates: [{ x, rung, y (gap centre), gap, amp, period, phase }], notes:
 * [{ x, y, rung }], finish (x of the finish), speed, length }. The gaps of bobbing gates are given
 * as their centre; js/rules.js moves them in time. Notes sit in each gap and halfway to the next,
 * on the line a singer follows.
 */
export function makeCourse(lv, seed = hashString(`guru-vokal:${lv.id}`)) {
  const rng = mulberry32(seed);
  const gates = [];
  let x = LEAD_IN, prev = 2, mode = 0, modeLeft = 0;
  for (let i = 0; i < lv.gates; i++) {
    let step;
    const pat = lv.pattern;
    if (pat === 'rawak') step = { rung: clampRung(prev + Math.round((rng() * 2 - 1) * lv.jump)) };
    else if (pat === 'kombo') step = Math.floor(i / 4) % 2 ? { rung: clampRung(prev + (rng() < 0.5 ? -1 : 1) * Math.max(2, lv.jump)) } : { rung: prev, tunnel: i % 4 !== 0 };
    else if (pat === 'campur') {
      // Runs of a few gates from one tune, then another.
      if (modeLeft <= 0) { mode = Math.floor(rng() * 5); modeLeft = 3 + Math.floor(rng() * 3); }
      modeLeft--;
      const name = ['terts', 'arpeggio', 'gelombang', 'kelima', 'tahan'][mode];
      step = PATTERNS[name](i, rng, prev);
      if (name === 'tahan' && modeLeft === 0) step.tunnel = false;
    } else step = PATTERNS[pat](i, rng, prev);
    // No leap bigger than the level allows.
    const rung = clampRung(Math.max(prev - lv.jump, Math.min(prev + lv.jump, step.rung)));
    const tunnel = Boolean(step.tunnel) && i > 0;
    if (i > 0) x += tunnel ? TUNNEL : lv.spacing * (0.92 + 0.16 * rng());
    const moves = !tunnel && i > 1 && rng() < lv.move;
    gates.push({
      x, rung, y: rungY(rung, lv.gap), gap: lv.gap, tunnel,
      amp: moves ? lv.amp : 0, period: 2.2 + rng() * 1.4, phase: rng() * Math.PI * 2,
    });
    prev = rung;
  }
  const finish = x + RUN_OUT;
  const course = { gates, notes: [], finish, speed: lv.speed, length: finish };
  // Notes: in each gap (where the bird passes it, a bobbing one included), and halfway along the
  // line to the next, but not inside a corridor (its gates stand close: a note between each would
  // pay a held note more than a sung tune).
  gates.forEach((g, i) => {
    course.notes.push({ x: g.x, y: gapAt(g, g.x / lv.speed), rung: g.rung });
    const nx = gates[i + 1];
    if (nx && !nx.tunnel) {
      const mx = (g.x + nx.x) / 2;
      course.notes.push({ x: mx, y: lineY(course, mx), rung: Math.round((g.rung + nx.rung) / 2) });
    }
  });
  return course;
}

/** A gate's gap centre at time t (seconds of the run). */
export const gapAt = (g, t) => g.y + (g.amp ? g.amp * Math.sin((2 * Math.PI * t) / g.period + g.phase) : 0);

/**
 * The singer's line at x: level through each gap, easing from one gap to the next between them.
 * (The bird is at x at time x / speed.)
 */
export function lineY(course, x) {
  const { gates, speed } = course;
  if (!gates.length) return 0.5;
  if (x <= gates[0].x) return gapAt(gates[0], gates[0].x / speed);
  for (let i = 0; i < gates.length - 1; i++) {
    const a = gates[i], b = gates[i + 1];
    if (x > b.x) continue;
    const ya = gapAt(a, x / speed), yb = gapAt(b, x / speed);
    const hold = GATE_W * 0.9;
    if (x <= a.x + hold) return ya;
    if (x >= b.x - hold) return yb;
    const u = (x - a.x - hold) / (b.x - a.x - 2 * hold);
    return ya + (yb - ya) * u * u * (3 - 2 * u);
  }
  const last = gates[gates.length - 1];
  return gapAt(last, x / speed);
}

// ---------- Cabaran Harian ----------

/**
 * Today's course: the same for everyone (seeded by the date), about as hard as the middle of the
 * map, on a stage that changes with the day.
 */
export function dailyLevel(date) {
  const h = hashString(`guru-vokal:harian:${date}`);
  const stage = STAGES[h % STAGES.length].id;
  return {
    id: `harian-${date}`, n: 0, daily: true, stage, name: 'Cabaran Harian', pattern: 'campur',
    gates: 20, gap: 0.33, speed: 0.34, spacing: 0.86, jump: 4, move: 0.35, amp: 0.06,
    tip: 'Laluan yang sama untuk semua pemain hari ini. Satu cubaan sahaja!',
  };
}
export const dailyCourse = (date) => makeCourse(dailyLevel(date), hashString(`guru-vokal:harian:${date}:course`));
