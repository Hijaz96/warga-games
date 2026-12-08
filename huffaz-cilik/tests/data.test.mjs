// Juz 30's text (juz30.js, written by tools/huffaz-data.mjs from Tanzil), the meanings and the
// names: every surah and ayah there, in order, and the shown and matched texts word for word.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SURAHS, BASMALAH } from '../js/juz30.js';
import { MAKSUD } from '../js/terjemahan.js';
import { NAMES } from '../js/names.js';
import { tokenize, words, normalize } from '../js/arabic.js';

// The number of ayat in each surah of Juz 30 (the standard Kufan count used in the Mushaf).
const AYAT = {
  78: 40, 79: 46, 80: 42, 81: 29, 82: 19, 83: 36, 84: 25, 85: 22, 86: 17, 87: 19, 88: 26, 89: 30,
  90: 20, 91: 15, 92: 21, 93: 11, 94: 8, 95: 8, 96: 19, 97: 5, 98: 8, 99: 8, 100: 11, 101: 11,
  102: 8, 103: 3, 104: 9, 105: 5, 106: 4, 107: 7, 108: 3, 109: 6, 110: 3, 111: 5, 112: 4, 113: 5,
  114: 6,
};

test('the 37 surahs of Juz 30, An-Naba\' to An-Nas, with 564 ayat', () => {
  assert.deepEqual(SURAHS.map((s) => s.no), Object.keys(AYAT).map(Number));
  for (const s of SURAHS) assert.equal(s.ayat.length, AYAT[s.no], `surah ${s.no}`);
  assert.equal(SURAHS.reduce((n, s) => n + s.ayat.length, 0), 564);
});

test('every ayah has its Uthmani and Simple-Clean text, and no basmalah left at the start', () => {
  for (const s of SURAHS) {
    assert.ok(s.ar && ['Makkiyah', 'Madaniyah'].includes(s.type), `surah ${s.no}`);
    for (const [u, c] of s.ayat) {
      assert.ok(u.trim() && c.trim(), `surah ${s.no}`);
      assert.notEqual(normalize(words(c).slice(0, 4).join(' ')), normalize(BASMALAH[1]), `surah ${s.no}`);
    }
  }
  assert.equal(normalize(BASMALAH[0]), normalize(BASMALAH[1]));
});

test('the shown (Uthmani) and matched (Simple-Clean) texts have the same words', () => {
  for (const s of SURAHS) {
    s.ayat.forEach(([u, c], i) => {
      assert.equal(words(u).length, words(c).length, `${s.no}:${i + 1}`);
      assert.equal(tokenize(u).length, tokenize(c).length, `${s.no}:${i + 1}`);
    });
  }
});

test('a meaning for every ayah, and a name for every surah', () => {
  for (const s of SURAHS) {
    assert.equal(MAKSUD[s.no]?.length, s.ayat.length, `surah ${s.no}`);
    assert.ok(MAKSUD[s.no].every((m) => m.length > 3));
    const n = NAMES[s.no];
    assert.ok(n?.ms && n.maksud && n.alias.length, `surah ${s.no}`);
  }
});
