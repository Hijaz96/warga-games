// Uji Minda's rules: the 20-question test for a seed, checking answers, points, the IQ estimate.
// Pure functions, no DOM, so tests can run them.
import { mulberry32, hashString } from '../../shared/rng.js';
import { PATTERNS, DOMAINS, tools } from './bank.js';

export const TOTAL = 20;
export const SECONDS = 10 * 60;
/**
 * How many questions of each domain: Abstrak 2, Visual & Spatial 3, Numerik 3, Memori Kerja 3
 * (the word to remember, the digit at a position, and one other), Logik 3, Kelajuan 2,
 * Verbal 2, Pemikiran Kritis 2.
 */
export const PER_DOMAIN = [2, 3, 3, 3, 3, 2, 2, 2];
/** The levels handed out over the 20 questions (1 easiest, 4 hardest). */
const LEVELS = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4];
/** An answer counts only once its question has shown this long (the page locks it till then). */
export const MIN_ANSWER_S = 0.6;
export const POINTS_EACH = 10;
/** Correct answers needed for the time bonus. */
export const BONUS_FROM = 14;
export const MAX_BONUS = 20;
export const MAX_POINTS = TOTAL * POINTS_EACH + MAX_BONUS;
/**
 * A test scores only from this many net marks (right answers less wrong ones' penalties), about
 * five answers better than chance: a test can't score below 0, so without it a run of quick
 * guesses would keep its lucky tests and lose nothing on the rest.
 */
export const MIN_NET = 50;

export const dailySeed = (date) => hashString(`uji-minda:${date}`);

/** In every test too: the digit at a position. */
export const MUST_HAVE = 'Kedudukan Digit';
/** And a word shown before the first question, asked at question 19 or 20. */
export const RECALL = 'Ingatan Tertunda';
const MEMORY = 3;

/** A question is usable if it can be answered: a choice must offer its answer among 2–5 options. */
export function usable(q) {
  if (q.kind !== 'choice') return true;
  const keys = q.options.map((o) => o.key);
  return keys.length >= 2 && keys.length <= 5 && keys.includes(q.answer) && new Set(keys).size === keys.length;
}

/**
 * The test for `seed`: 20 questions, PER_DOMAIN of each domain in a shuffled order, levels
 * shuffled too, no pattern twice. Memori Kerja's three: RECALL (the word from the start) at
 * question 19 or 20, and, in a shuffled order elsewhere, MUST_HAVE (the digit at a position)
 * and any other memory task. The same seed always gives the same test.
 */
export function makeTest(seed) {
  const rng = mulberry32(seed);
  const t = tools(rng);
  // Everything but the recall shuffled, then the recall put in at question 19 or 20.
  const domains = t.shuffle(PER_DOMAIN.flatMap((n, d) => Array(d === MEMORY ? n - 1 : n).fill(d)));
  const recallAt = TOTAL - 1 - t.R(0, 1);
  domains.splice(recallAt, 0, MEMORY);
  const levels = t.shuffle(LEVELS);
  const used = new Set();
  const memorySlots = t.shuffle(['must', 'any']);
  return domains.map((d, i) => {
    let pool = PATTERNS.filter((p) => p.d === d && !used.has(p.name) && p.name !== RECALL);
    if (i === recallAt) pool = PATTERNS.filter((p) => p.name === RECALL);
    else if (d === MEMORY) {
      const slot = memorySlots.shift();
      if (slot === 'must') pool = pool.filter((p) => p.name === MUST_HAVE);
      else pool = pool.filter((p) => p.name !== MUST_HAVE);
    }
    for (let attempt = 0; attempt < 20; attempt++) {
      const p = t.pick(pool);
      const q = p.fn(t, levels[i]);
      if (!usable(q)) continue;
      used.add(p.name);
      return { ...q, domain: d, domainName: DOMAINS[d], pattern: p.name, level: levels[i] };
    }
    throw new Error(`no usable question for domain ${d}`);
  });
}

/** A typed answer as compared: no spaces, upper case. */
export const normalise = (s) => String(s ?? '').replace(/\s+/g, '').toUpperCase();

/**
 * The answer as stored for question `q`, from what the page collected: an option key (choice),
 * text (input), the chosen squares (cells), the presses (sequence) or the tapped square
 * (search). Null when skipped.
 */
export function answerOf(q, given) {
  if (given == null) return null;
  if (q.kind === 'input') return normalise(given) || null;
  if (q.kind === 'cells') return [...given].map(Number).sort((a, b) => a - b).join(',');
  if (q.kind === 'sequence') return [...given].join('');
  return String(given);
}

export const isRight = (q, answer) => answer != null && answer === (q.kind === 'input' ? normalise(q.answer) : q.answer);

/** How many answers a guess picks from: a choice's options, a search's squares (others: no guessing). */
export function chancesOf(q) {
  if (q.kind === 'choice') return q.options.length;
  if (q.kind === 'search') return q.search * q.search;
  return Infinity;
}

/**
 * What a wrong answer costs: 10 / (choices − 1), so a guess gains nothing on average (5 options:
 * −2.5, 4: −3.3, 2: −10) and Langkau, which costs nothing, is worth the same as a guess. Answers
 * hardly ever guessed right (squares to pick, numbers in order) cost nothing.
 */
export const penaltyFor = (q) => (Number.isFinite(chancesOf(q)) ? POINTS_EACH / (chancesOf(q) - 1) : 0);

/**
 * Points from net marks and correct answers: nothing below MIN_NET; otherwise the net marks
 * (rounded), plus 1 for every 30 s left (at most 20) once 14 or more are correct.
 */
export function pointsFor(net, correct, secondsLeft) {
  const marks = Math.round(net);
  if (marks < MIN_NET) return 0;
  const bonus = correct >= BONUS_FROM ? Math.min(MAX_BONUS, Math.floor(Math.max(0, secondsLeft) / 30)) : 0;
  return marks + bonus;
}

/**
 * The IQ estimate, on the usual scale (average 100, standard deviation 15), from the net marks
 * in answers (net / 10: what a player knew, as lucky guesses and their penalties even out). It
 * assumes a typical player nets MEAN_NET answers, give or take SD_NET: about 12/20 right with
 * the rest guessed is 100, 20/20 about 133. Once 14 or more are right, time left counts for up
 * to one more answer (all 5 minutes or more left). An estimate for fun, not a normed test:
 * MEAN_NET and SD_NET are assumptions, to adjust once real scores show how people actually do.
 */
export const MEAN_NET = 10;
export const SD_NET = 4.5;
export const IQ_MIN = 70;
export const IQ_MAX = 145;

/** How far above or below a typical player, in standard deviations. */
function zScore(net, correct, secondsLeft) {
  const time = correct >= BONUS_FROM ? Math.min(1, Math.max(0, secondsLeft) / 300) : 0;
  return (net / POINTS_EACH + time - MEAN_NET) / SD_NET;
}

export const iqEstimate = (net, correct, secondsLeft) =>
  Math.min(IQ_MAX, Math.max(IQ_MIN, Math.round(100 + 15 * zScore(net, correct, secondsLeft))));

/** The share of people (0–1) below an IQ, from the normal curve (Abramowitz–Stegun erf). */
export function shareBelow(iq) {
  const x = (iq - 100) / 15 / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + Math.sign(x) * erf);
}

/** A title for an IQ, and where it stands: "Lebih tinggi daripada sekitar 84% orang". */
export function rankFor(iq) {
  const below = Math.min(99, Math.max(1, Math.round(shareBelow(iq) * 100)));
  const percentile = `Lebih tinggi daripada sekitar ${below}% orang`;
  if (iq >= 130) return { rank: 'Genius Kampus', percentile };
  if (iq >= 120) return { rank: 'Pemikir Analitik Unggul', percentile };
  if (iq >= 110) return { rank: 'Pemikir Strategik', percentile };
  if (iq >= 90) return { rank: 'Penaakul Seimbang', percentile };
  return { rank: 'Pemikir Berpotensi', percentile };
}

/**
 * A finished (or cut-short) test: `answers` holds each question's stored answer (null if
 * skipped or not reached). net: the right answers' 10 each less the wrong ones' penalties.
 */
export function score(questions, answers, secondsLeft) {
  const byDomain = DOMAINS.map(() => ({ right: 0, total: 0 }));
  let correct = 0, wrong = 0, net = 0;
  questions.forEach((q, i) => {
    byDomain[q.domain].total += 1;
    if (isRight(q, answers[i])) {
      correct += 1;
      net += POINTS_EACH;
      byDomain[q.domain].right += 1;
    } else if (answers[i] != null) {
      wrong += 1;
      net -= penaltyFor(q);
    }
  });
  const iq = iqEstimate(net, correct, secondsLeft);
  return {
    correct,
    wrong,
    answered: answers.filter((a) => a != null).length,
    net: Math.round(net),
    points: pointsFor(net, correct, secondsLeft),
    iq,
    ...rankFor(iq),
    byDomain,
  };
}
