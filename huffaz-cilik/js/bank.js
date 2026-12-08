// Huffaz Cilik's written questions, made from Juz 30's text with a seeded random source, so the
// same seed always gives the same round (Cabaran Harian is the same for everyone that day). Pure,
// no DOM (unit-tested in tests/bank.test.mjs).
//
// A question is { key, type, surah, ayah, input, ask, … }:
//  input 'choice' — options: [{ text, ar }], answer: the right option's index
//  input 'order'  — tiles: [{ text, ar }], answer: the tiles' texts in the right order
//  input 'match'  — left / right: [{ text, ar }], pairs: for each left, the index of its right
//  input 'type'   — script 'ar' | 'latin' | 'digits', judge 'word' | 'name' | 'number' | 'ayah',
//                   answers (what counts), and for 'ayah' the words to type
// `show` says what to put on the card: { ayah: [surah, ayah], blank, hide, audio, cue }.
import { mulberry32, shuffle } from '../../shared/rng.js';
import { SURAHS } from './juz30.js';
import { NAMES } from './names.js';
import { words, tokenize, normalize, sameWord, letters as spelling } from './arabic.js';
import { ROUND, LEVELS } from './rules.js';

const BY_NO = Object.fromEntries(SURAHS.map((s) => [s.no, s]));
export const ORDER = SURAHS.map((s) => s.no);
export const surahOf = (no) => BY_NO[no];
export const nameOf = (no) => NAMES[no]?.ms ?? String(no);

/** The Uthmani words of an ayah, and the same ayah's Simple-Clean words. */
const uWords = (no, a) => words(BY_NO[no].ayat[a - 1][0]);
const cWords = (no, a) => words(BY_NO[no].ayat[a - 1][1]);
const key = (no, a) => normalize(BY_NO[no].ayat[a - 1][1]);

/** Shown text of an ayah, cut to its first `max` words with an ellipsis when longer. */
function opening(no, a, max = 7) {
  const w = uWords(no, a);
  return w.length > max ? `${w.slice(0, max).join(' ')} …` : w.join(' ');
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

/** `n` items of `pool` whose key() differs from each other's and from every key in `taken`. */
function distinct(rng, pool, n, keyOf, taken = []) {
  const seen = new Set(taken);
  const out = [];
  for (const item of shuffle(pool, rng)) {
    const k = keyOf(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
    if (out.length === n) break;
  }
  return out;
}

/** Puts the right option among the others at a random place: { options, answer }. */
function place(rng, right, others) {
  const answer = Math.floor(rng() * (others.length + 1));
  const options = others.slice();
  options.splice(answer, 0, right);
  return { options, answer };
}

/** Which surah holds each ayah text (to leave out ayat that more than one surah shares). */
const OWNERS = new Map();
for (const s of SURAHS) s.ayat.forEach((_, i) => {
  const k = key(s.no, i + 1);
  OWNERS.set(k, new Set([...(OWNERS.get(k) ?? []), s.no]));
});

// ---------- the kinds of question ----------

/** Sambung Ayat (and Dengar & Sambung, with the ayah heard rather than read): which ayah comes next? */
function sambung(ctx, no, { listen = false } = {}) {
  const s = BY_NO[no];
  if (s.ayat.length < 2) return null;
  const a = 1 + Math.floor(ctx.rng() * (s.ayat.length - 1));
  const right = { no, a: a + 1 };
  // Other ayat of this surah first, then of the surahs beside it; never the shown ayah or the
  // answer's own text, and no two options that open with the same words.
  const near = [no, no + 1, no - 1, no + 2, no - 2].filter((n) => BY_NO[n]);
  const pool = near.flatMap((n) => range(BY_NO[n].ayat.length).map((x) => ({ no: n, a: x })));
  const optKey = (o) => normalize(opening(o.no, o.a));
  const sameSurah = pool.filter((o) => o.no === no);
  let others = distinct(ctx.rng, sameSurah, 3, optKey, [optKey(right), optKey({ no, a })]);
  if (others.length < 3) others = others.concat(distinct(ctx.rng, pool.filter((o) => o.no !== no), 3 - others.length, optKey, [optKey(right), optKey({ no, a }), ...others.map(optKey)]));
  if (others.length < 3) return null;
  const { options, answer } = place(ctx.rng, right, others);
  return {
    type: listen ? 'dengar' : 'sambung', surah: no, ayah: a, input: 'choice',
    ask: listen ? 'Dengar ayat ini. Apakah ayat seterusnya?' : 'Apakah ayat seterusnya?',
    show: { ayah: [no, a], hide: listen, audio: listen },
    options: options.map((o) => ({ text: opening(o.no, o.a), ar: true })),
    answer,
    reveal: { ayah: [no, a + 1] },
  };
}

/** Teka Surah: which surah is this ayah from? Chosen on Mudah, typed in Rumi above it. */
function teka(ctx, no) {
  const s = BY_NO[no];
  const own = range(s.ayat.length).filter((a) => OWNERS.get(key(no, a)).size === 1 && cWords(no, a).length >= 2);
  if (!own.length) return null;
  const a = pick(ctx.rng, own);
  const q = { type: 'teka', surah: no, ayah: a, ask: 'Ayat ini dari surah apa?', show: { ayah: [no, a] }, reveal: { name: no } };
  if (ctx.level === 'mudah') {
    const others = distinct(ctx.rng, ORDER.filter((n) => n !== no), 3, String);
    const { options, answer } = place(ctx.rng, no, others);
    return { ...q, input: 'choice', options: options.map((n) => ({ text: nameOf(n), ar: false })), answer };
  }
  return { ...q, input: 'type', script: 'latin', judge: 'name', answers: [nameOf(no)] };
}

/** Isi Tempat Kosong: a word left out. Mudah picks it from four; Sederhana puts its letters in order; Mahir types it. */
function isi(ctx, no) {
  const s = BY_NO[no];
  const maxLetters = ctx.level === 'sederhana' ? 7 : 12;
  const spots = [];
  for (let a = 1; a <= s.ayat.length; a++) {
    const cw = cWords(no, a);
    if (cw.length < 2) continue;
    cw.forEach((w, i) => {
      const n = (ctx.level === 'sederhana' ? spelling(w) : normalize(w).replace(/ /g, '')).length;
      if (n >= 3 && n <= maxLetters) spots.push({ a, i });
    });
  }
  if (!spots.length) return null;
  const { a, i } = pick(ctx.rng, spots);
  const uw = uWords(no, a)[i];
  const cw = cWords(no, a)[i];
  const target = normalize(cw).replace(/ /g, '');
  const q = { type: 'isi', surah: no, ayah: a, ask: 'Lengkapkan perkataan yang tertinggal.', show: { ayah: [no, a], blank: i }, reveal: { word: uw } };
  if (ctx.level === 'mudah') {
    // Other words of about the same length: this surah's first (they sound like it), then from
    // anywhere in the juz (not only the surahs near it), to make up three.
    const near = (n) => range(BY_NO[n].ayat.length).flatMap((x) => uWords(n, x))
      .filter((w) => Math.abs(tokenize(w)[0]?.length - target.length) <= 2);
    // Neither spelling of the answer (Uthmani and Simple-Clean can differ by a letter) may come back as another option.
    const taken = [target, tokenize(uw)[0]];
    const unlike = (w) => !sameWord(target, tokenize(w)[0]);
    const own = distinct(ctx.rng, near(no), 2, (w) => tokenize(w)[0], taken).filter(unlike);
    const rest = distinct(ctx.rng, ORDER.filter((n) => n !== no).flatMap(near), 6, (w) => tokenize(w)[0], [...taken, ...own.map((w) => tokenize(w)[0])]).filter(unlike);
    const others = [...own, ...rest].slice(0, 3);
    if (others.length < 3) return null;
    const { options, answer } = place(ctx.rng, uw, others);
    return { ...q, input: 'choice', options: options.map((text) => ({ text, ar: true })), answer };
  }
  if (ctx.level === 'sederhana') {
    // The tiles spell the word as written (ة, ى, the hamza forms), not its folded matching form.
    const word = spelling(cw);
    const letters = [...word];
    let tiles = shuffle(letters, ctx.rng);
    for (let t = 0; t < 5 && tiles.join('') === word; t++) tiles = shuffle(letters, ctx.rng);
    return { ...q, input: 'order', ask: 'Susun huruf perkataan yang tertinggal.', tiles: tiles.map((text) => ({ text, ar: true })), answer: letters };
  }
  return { ...q, input: 'type', script: 'ar', judge: 'word', answers: [cw, uw] };
}

/** Susun Ayat: the words of an ayah (up to 8 of them) to put in order. */
function susun(ctx, no) {
  const s = BY_NO[no];
  const fits = range(s.ayat.length).filter((a) => { const n = uWords(no, a).length; return n >= 3 && n <= 8; });
  let a;
  let count;
  if (fits.length) {
    a = pick(ctx.rng, fits);
    count = uWords(no, a).length;
  } else {
    // Only long ayat: the opening seven words of one.
    a = 1 + Math.floor(ctx.rng() * s.ayat.length);
    count = Math.min(7, uWords(no, a).length);
    if (count < 3) return null;
  }
  const right = uWords(no, a).slice(0, count);
  let tiles = shuffle(right, ctx.rng);
  for (let t = 0; t < 5 && tiles.join(' ') === right.join(' '); t++) tiles = shuffle(right, ctx.rng);
  return {
    type: 'susun', surah: no, ayah: a, input: 'order', ask: 'Susun perkataan mengikut ayat.',
    show: { ayah: [no, a], hide: true, cut: count < uWords(no, a).length },
    tiles: tiles.map((text) => ({ text, ar: true })), answer: right, reveal: { ayah: [no, a] },
  };
}

/**
 * Suai Padan: four pairs. Mudah: surah names with their opening words. Sederhana: short ayat with
 * their meanings (when the meanings are there), else as Mudah.
 */
function padan(ctx, no) {
  if (ctx.level === 'sederhana' && ctx.maksud) {
    const shortOnes = (n) => range(BY_NO[n].ayat.length).filter((a) => uWords(n, a).length <= 6 && (ctx.maksud[n]?.[a - 1]?.length ?? 999) <= 90);
    let pool = shortOnes(no).map((a) => ({ no, a }));
    if (pool.length < 4) pool = pool.concat(ORDER.filter((n) => n !== no).flatMap((n) => shortOnes(n).map((a) => ({ no: n, a }))));
    // Each column unique on its own: two ayat written alike (109:3 and 109:5) with different
    // meanings, or one meaning for two ayat, would make a right-looking pair count as wrong.
    const texts = new Set();
    const meanings = new Set();
    const four = [];
    for (const o of shuffle(pool, ctx.rng)) {
      const t = key(o.no, o.a);
      const m = ctx.maksud[o.no][o.a - 1];
      if (texts.has(t) || meanings.has(m)) continue;
      texts.add(t);
      meanings.add(m);
      four.push(o);
      if (four.length === 4) break;
    }
    if (four.length === 4) {
      const right = shuffle(four.map((_, i) => i), ctx.rng);
      // On one surah only when all four are from it; else no surah's progress takes its marks.
      const one = four.every((o) => o.no === no);
      return {
        type: 'padan', surah: one ? no : null, ayah: one ? four[0].a : null, input: 'match', ask: 'Padankan ayat dengan maksudnya.', meaning: true,
        show: {},
        left: four.map((o) => ({ text: uWords(o.no, o.a).join(' '), ar: true })),
        right: right.map((i) => ({ text: ctx.maksud[four[i].no][four[i].a - 1], ar: false })),
        pairs: four.map((_, i) => right.indexOf(i)),
      };
    }
  }
  const names = [no, ...distinct(ctx.rng, ORDER.filter((n) => n !== no), 3, String)];
  const order = shuffle(names, ctx.rng);
  const right = shuffle(order.map((_, i) => i), ctx.rng);
  return {
    // Four surahs: on none of them (like Urutan Surah), for progress and for the card's label.
    type: 'padan', surah: null, ayah: null, input: 'match', ask: 'Padankan nama surah dengan permulaannya.',
    show: {},
    left: order.map((n) => ({ text: nameOf(n), ar: false })),
    right: right.map((i) => ({ text: opening(order[i], 1, 4), ar: true })),
    pairs: order.map((_, i) => right.indexOf(i)),
  };
}

/** Urutan Surah: four surah names in the Mushaf's order. */
function urutan(ctx, no) {
  const four = [no, ...distinct(ctx.rng, ORDER.filter((n) => n !== no), 3, String)];
  const answer = four.slice().sort((a, b) => a - b).map(nameOf);
  let tiles = shuffle(four, ctx.rng).map(nameOf);
  for (let t = 0; t < 5 && tiles.join() === answer.join(); t++) tiles = shuffle(four, ctx.rng).map(nameOf);
  return {
    type: 'urutan', surah: null, ayah: null, input: 'order', ask: 'Susun surah ini mengikut susunan dalam mushaf.',
    show: {}, tiles: tiles.map((text) => ({ text, ar: false })), answer,
  };
}

/** Bilangan Ayat: how many ayat a surah has, typed. */
function bilangan(ctx, no) {
  return {
    type: 'bilangan', surah: no, ayah: null, input: 'type', script: 'digits', judge: 'number',
    ask: `Surah ${nameOf(no)} ada berapa ayat?`, show: {}, answers: [String(BY_NO[no].ayat.length)],
  };
}

/** Maksud Ayat: which is this ayah's meaning? */
function maksud(ctx, no) {
  if (!ctx.maksud?.[no]) return null;
  const fits = (n) => range(BY_NO[n].ayat.length).filter((a) => (ctx.maksud[n]?.[a - 1]?.length ?? 999) <= 160);
  const mine = fits(no);
  if (!mine.length) return null;
  const a = pick(ctx.rng, mine);
  const right = ctx.maksud[no][a - 1];
  const pool = [no, no + 1, no - 1, no + 2].filter((n) => BY_NO[n]).flatMap((n) => fits(n).map((x) => ctx.maksud[n][x - 1]));
  const others = distinct(ctx.rng, pool, 3, (t) => t, [right]);
  if (others.length < 3) return null;
  const { options, answer } = place(ctx.rng, right, others);
  return {
    type: 'maksud', surah: no, ayah: a, input: 'choice', ask: 'Apakah maksud ayat ini?',
    show: { ayah: [no, a] }, options: options.map((text) => ({ text, ar: false })), answer,
  };
}

/** Tulis Ayat: a short ayah (2 to 6 words) typed whole, with the ayah before it as the cue. */
function tulis(ctx, no) {
  const s = BY_NO[no];
  const fits = range(s.ayat.length).filter((a) => { const n = cWords(no, a).length; return n >= 2 && n <= 6; });
  if (!fits.length) return null;
  const a = pick(ctx.rng, fits);
  return {
    type: 'tulis', surah: no, ayah: a, input: 'type', script: 'ar', judge: 'ayah',
    ask: a > 1 ? 'Tulis ayat selepas ayat ini.' : `Tulis ayat pertama Surah ${nameOf(no)}.`,
    show: a > 1 ? { ayah: [no, a - 1], cue: true } : {},
    words: cWords(no, a), answers: [s.ayat[a - 1][1]], reveal: { ayah: [no, a] },
  };
}

/**
 * The kinds of question, the levels each is asked at, and how many a round may have at most.
 * `one` marks those asked about the surah itself, which make no sense when the round is one surah.
 */
export const TYPES = {
  sambung: { make: (c, n) => sambung(c, n), levels: ['mudah', 'sederhana'], most: 3 },
  dengar: { make: (c, n) => sambung(c, n, { listen: true }), levels: ['sederhana', 'mahir'], most: 2, online: true },
  teka: { make: teka, levels: ['mudah', 'sederhana', 'mahir'], most: 2, many: true },
  isi: { make: isi, levels: ['mudah', 'sederhana', 'mahir'], most: 3 },
  susun: { make: susun, levels: ['sederhana', 'mahir'], most: 3 },
  padan: { make: padan, levels: ['mudah', 'sederhana'], most: 2 },
  urutan: { make: urutan, levels: ['mudah'], most: 1 },
  bilangan: { make: bilangan, levels: ['mudah'], most: 1 },
  maksud: { make: maksud, levels: ['mudah', 'sederhana'], most: 2, meaning: true },
  tulis: { make: tulis, levels: ['mahir'], most: 3 },
};

/** The kinds asked at a level, given what is to hand (the meanings, the network) and the round's surahs. */
export function typesFor(level, { maksud: m = null, online = false, single = false } = {}) {
  return Object.entries(TYPES)
    .filter(([, t]) => t.levels.includes(level) && (!t.meaning || m) && (!t.online || online) && (!t.many || !single))
    .map(([name]) => name);
}

/**
 * A written round: ROUND questions at `level` on the surahs in `scope` (numbers), from `seed`.
 * The kinds take turns, shuffled, each no more than its limit; the same ayah isn't asked twice the
 * same way while another can be.
 */
export function makeRound({ seed, level, scope, maksud: m = null, online = false, count = ROUND }) {
  if (!LEVELS.includes(level)) throw new Error(`level ${level}`);
  const rng = mulberry32(seed);
  const surahs = scope?.length ? scope : ORDER;
  const ctx = { rng, level, maksud: m };
  const kinds = typesFor(level, { maksud: m, online, single: surahs.length === 1 });
  const used = new Map();
  const seen = new Set();
  const out = [];
  let deck = [];
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    if (!deck.length) deck = shuffle(kinds, rng);
    const kind = deck.pop();
    if ((used.get(kind) ?? 0) >= TYPES[kind].most && tries < count * 10) continue;
    const no = pick(rng, surahs);
    const q = TYPES[kind].make(ctx, no);
    if (!q) continue;
    q.key = `${q.type}:${q.surah ?? ''}:${q.ayah ?? ''}:${q.show?.blank ?? ''}`;
    if (seen.has(q.key) && tries < count * 10) continue;
    seen.add(q.key);
    used.set(kind, (used.get(kind) ?? 0) + 1);
    out.push(q);
  }
  return out;
}
