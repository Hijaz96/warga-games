// Arabic text for matching, not for showing: what a typed answer or a recitation is compared with.
// Pure functions, no DOM (unit-tested in tests/arabic.test.mjs).
//
// The marks are taken off and letters with several written forms made one, so "ٱلرَّحْمَٰنِ",
// "الرحمن" and "الرحمان" (what speech recognition might write) all come out close. The Uthmani
// text (shown) and the Simple-Clean text (matched) split some words differently: the call "يا"
// stands alone in Simple-Clean but is joined to the next word in Uthmani ("يَٰٓأَيُّهَا"), so
// tokenize() joins it, and both texts then have the same words.

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** Letters only, in one form: no harakat, Quranic marks or tatweel; alif, ya, ta marbutah and hamza seats folded. */
export function normalize(s) {
  return String(s ?? '')
    .replace(MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A word's letters as spelt, for spelling it out: marks, tatweel and spaces off, but no letter
 * folded (ة, ى and the hamza forms stay), unlike normalize(), which is for comparing.
 */
export const letters = (s) => String(s ?? '').replace(MARKS, '').replace(/\s+/g, '');

/** The words of a text, as written (marks kept), with a lone vocative "يا" joined to the word after it. */
export function words(text) {
  const out = [];
  const parts = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    if (normalize(parts[i]) === 'يا' && i + 1 < parts.length) {
      out.push(`${parts[i]} ${parts[i + 1]}`);
      i++;
    } else out.push(parts[i]);
  }
  return out;
}

/** The words of a text, each normalized, with spaces inside a joined word taken out. */
export const tokenize = (text) => words(text).map((w) => normalize(w).replace(/ /g, '')).filter(Boolean);

/** Edit distance between two strings (insert, delete, change one letter). */
export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** How many letters a word may be off and still count: none up to 3 letters, 1 up to 7, then 2. */
export const slack = (len) => (len <= 3 ? 0 : len <= 7 ? 1 : 2);

/** Whether a heard or typed word (normalized) is the expected one (normalized), allowing slack. */
export function sameWord(expected, heard) {
  if (!expected || !heard) return false;
  return levenshtein(expected, heard) <= slack(expected.length);
}

/** A typed word against the answer: 'right', 'close' (one letter off, words of 4 letters or more), or 'wrong'. */
export function judgeWord(answers, typed) {
  const t = normalize(typed).replace(/ /g, '');
  if (!t) return 'wrong';
  const list = (Array.isArray(answers) ? answers : [answers]).map((a) => normalize(a).replace(/ /g, ''));
  if (list.includes(t)) return 'right';
  if (list.some((a) => a.length >= 4 && levenshtein(a, t) <= 1)) return 'close';
  return 'wrong';
}

/** How far ahead of the next expected word a heard word may be found (the words passed are missed). */
export const LOOKAHEAD = 3;

/**
 * Follows a recitation (or a typed ayah) through the expected words, both lists normalized
 * (tokenize). Each heard word is looked for among the next few expected words: found, the
 * expected words before it are marked missed and it is marked right; not found, it is ignored
 * (speech recognition adds words of its own). A word that recognition split in two, or two it
 * ran together, still matches.
 *
 * Returns { status, next }: status[i] is 'ok', 'miss' or null (not reached yet); next is the
 * index of the next expected word.
 */
export function align(expected, heard, start = 0, status = expected.map(() => null)) {
  const st = status.slice();
  let i = start;
  for (let j = 0; j < heard.length && i < expected.length; j++) {
    // The first expected word in reach that this heard word is: { at, span (expected words), used (heard words) }.
    let hit = null;
    for (let k = i; k < Math.min(expected.length, i + LOOKAHEAD + 1) && !hit; k++) {
      if (sameWord(expected[k], heard[j])) hit = { at: k, span: 1, used: 1 };
      else if (j + 1 < heard.length && sameWord(expected[k], heard[j] + heard[j + 1])) hit = { at: k, span: 1, used: 2 };
      else if (k + 1 < expected.length && sameWord(expected[k] + expected[k + 1], heard[j])) hit = { at: k, span: 2, used: 1 };
    }
    if (!hit) continue;
    for (let m = i; m < hit.at; m++) st[m] = 'miss';
    for (let m = hit.at; m < hit.at + hit.span; m++) st[m] = 'ok';
    i = hit.at + hit.span;
    j += hit.used - 1;
  }
  return { status: st, next: i };
}
