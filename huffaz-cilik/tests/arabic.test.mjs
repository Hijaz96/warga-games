// Matching Arabic: normalizing, words, typed answers, and following a recitation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, words, tokenize, levenshtein, sameWord, judgeWord, align } from '../js/arabic.js';
import { SURAHS } from '../js/juz30.js';

const ayah = (s, a) => SURAHS.find((x) => x.no === s).ayat[a - 1];

test('normalize takes off the marks and folds the letters', () => {
  assert.equal(normalize('ٱلرَّحْمَٰنِ'), 'الرحمن');
  assert.equal(normalize('قُلْ هُوَ ٱللَّهُ أَحَدٌ'), 'قل هو الله احد');
  assert.equal(normalize('ٱلصَّلَوٰةَ'), normalize('الصلوة'));
  assert.equal(normalize('مُوسَىٰ'), 'موسي');
  assert.equal(normalize('  hello 12 كلا  '), 'كلا');
});

test('words joins the vocative ya to the word after it', () => {
  assert.deepEqual(words('يا أيها الكافرون'), ['يا أيها', 'الكافرون']);
  assert.equal(tokenize('يا أيها الكافرون')[0], 'ياايها');
  // The Uthmani spelling of the same word is one letter off, so the two still match.
  assert.ok(sameWord(tokenize('يا أيها')[0], tokenize('يَٰٓأَيُّهَا')[0]));
  // Both texts of Al-Kafirun 1 give the same words.
  const [u, c] = ayah(109, 1);
  assert.equal(words(u).length, 3);
  assert.equal(words(c).length, 3);
});

test('levenshtein and the slack allowed for a word', () => {
  assert.equal(levenshtein('كتاب', 'كتب'), 1);
  assert.equal(levenshtein('', 'abc'), 3);
  assert.ok(sameWord('الناس', 'النس'));
  assert.ok(!sameWord('لم', 'لن'), 'short words must be exact');
  assert.ok(sameWord('المستقيم', 'المستقم'));
});

test('judgeWord: right, close (one letter off), or wrong', () => {
  assert.equal(judgeWord('الفلق', 'الفلق'), 'right');
  assert.equal(judgeWord('ٱلْفَلَقِ', 'الفلق'), 'right', 'marks never count');
  assert.equal(judgeWord('الفلق', 'الفلك'), 'close');
  assert.equal(judgeWord('هو', 'هي'), 'wrong', 'short words have no close');
  assert.equal(judgeWord('الفلق', 'الناس'), 'wrong');
  assert.equal(judgeWord('الفلق', ''), 'wrong');
  assert.equal(judgeWord(['الصلاة', 'ٱلصَّلَوٰةَ'], 'الصلوة'), 'right', 'either spelling');
});

test('align follows a perfect recitation', () => {
  const exp = tokenize(ayah(112, 1)[1]);
  const r = align(exp, tokenize('قل هو الله احد'));
  assert.deepEqual(r.status, ['ok', 'ok', 'ok', 'ok']);
  assert.equal(r.next, 4);
});

test('align marks a skipped word missed and ignores extra words', () => {
  const exp = tokenize('قل اعوذ برب الناس');
  const r = align(exp, tokenize('قل امم برب الناس'));
  assert.deepEqual(r.status, ['ok', 'miss', 'ok', 'ok']);
  const extra = align(exp, tokenize('قل يعني اعوذ برب الناس'));
  assert.deepEqual(extra.status, ['ok', 'ok', 'ok', 'ok']);
});

test('align leaves words not reached yet as null, and carries on from where it stopped', () => {
  const exp = tokenize('قل اعوذ برب الناس');
  const first = align(exp, tokenize('قل اعوذ'));
  assert.deepEqual(first.status, ['ok', 'ok', null, null]);
  const rest = align(exp, tokenize('برب الناس'), first.next, first.status);
  assert.deepEqual(rest.status, ['ok', 'ok', 'ok', 'ok']);
});

test('align copes with words split apart or run together', () => {
  const exp = tokenize('الذي هم فيه مختلفون');
  assert.deepEqual(align(exp, ['الذي', 'هم', 'في', 'ه', 'مختلفون']).status, ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(align(exp, ['الذيهم', 'فيه', 'مختلفون']).status, ['ok', 'ok', 'ok', 'ok']);
});

test('align keeps its place through repeated words (Al-Kafirun)', () => {
  const exp = SURAHS.find((x) => x.no === 109).ayat.flatMap(([, c]) => tokenize(c));
  const all = align(exp, exp);
  assert.ok(all.status.every((s) => s === 'ok'));
  assert.equal(all.next, exp.length);
});
