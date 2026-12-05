// The written questions: every kind can be answered, for every surah, at every level, over many
// seeds; the same seed gives the same round.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, TYPES, typesFor, ORDER, surahOf } from '../js/bank.js';
import { LEVELS, ROUND, judgeName } from '../js/rules.js';
import { judgeWord, tokenize, align } from '../js/arabic.js';
import { MAKSUD } from '../js/terjemahan.js';
import { mulberry32 } from '../../shared/rng.js';

/** Whether a question is well formed and its own answer would be marked right. */
function check(q) {
  const where = `${q.type} ${q.surah}:${q.ayah}`;
  assert.ok(q.ask, where);
  switch (q.input) {
    case 'choice': {
      assert.ok(q.options.length >= 2, where);
      assert.ok(q.answer >= 0 && q.answer < q.options.length, where);
      const texts = q.options.map((o) => o.text);
      assert.equal(new Set(texts).size, texts.length, `${where}: options repeat`);
      break;
    }
    case 'order': {
      assert.equal(q.tiles.length, q.answer.length, where);
      assert.deepEqual(q.tiles.map((t) => t.text).sort(), q.answer.slice().sort(), `${where}: tiles are the answer's`);
      assert.ok(q.tiles.length >= 2, where);
      break;
    }
    case 'match': {
      assert.equal(q.left.length, q.right.length, where);
      assert.deepEqual(q.pairs.slice().sort(), q.right.map((_, i) => i), `${where}: one right for each left`);
      break;
    }
    case 'type': {
      assert.ok(q.answers.length, where);
      if (q.judge === 'word') assert.equal(judgeWord(q.answers, q.answers[0]), 'right', where);
      if (q.judge === 'name') assert.equal(judgeName(q.surah, q.answers[0]), 'right', where);
      if (q.judge === 'number') assert.match(q.answers[0], /^\d+$/, where);
      if (q.judge === 'ayah') {
        const exp = tokenize(q.words.join(' '));
        assert.ok(align(exp, tokenize(q.answers[0])).status.every((s) => s === 'ok'), where);
      }
      break;
    }
    default:
      assert.fail(`${where}: input ${q.input}`);
  }
}

test('every kind, at each of its levels, for every surah it can be made for', () => {
  for (const [name, t] of Object.entries(TYPES)) {
    for (const level of t.levels) {
      let made = 0;
      for (const no of ORDER) {
        for (let seed = 1; seed <= 6; seed++) {
          const q = t.make({ rng: mulberry32(seed * 7919 + no), level, maksud: MAKSUD }, no);
          if (!q) continue;
          made++;
          assert.equal(q.type, name);
          check(q);
        }
      }
      assert.ok(made > ORDER.length, `${name} at ${level}: only ${made}`);
    }
  }
});

test('a round has ROUND questions, for one surah or the whole Juz, at every level, over 200 seeds', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 200; seed++) {
      const scope = seed % 3 === 0 ? [] : [ORDER[seed % ORDER.length]];
      const round = makeRound({ seed, level, scope, maksud: seed % 2 ? MAKSUD : null, online: seed % 4 === 0 });
      assert.equal(round.length, ROUND, `${level} seed ${seed}`);
      for (const q of round) check(q);
      if (scope.length) {
        for (const q of round) if (q.type !== 'urutan' && q.type !== 'padan') assert.equal(q.surah, scope[0]);
        assert.ok(!round.some((q) => q.type === 'teka'), 'no Teka Surah in a one-surah round');
      }
    }
  }
});

test('the same seed gives the same round', () => {
  const a = makeRound({ seed: 42, level: 'sederhana', scope: [], maksud: MAKSUD });
  const b = makeRound({ seed: 42, level: 'sederhana', scope: [], maksud: MAKSUD });
  assert.deepEqual(a, b);
  const c = makeRound({ seed: 43, level: 'sederhana', scope: [], maksud: MAKSUD });
  assert.notDeepEqual(a.map((q) => q.key), c.map((q) => q.key));
});

test('kinds that need the meanings or the network are left out without them', () => {
  assert.ok(!typesFor('mudah', {}).includes('maksud'));
  assert.ok(typesFor('mudah', { maksud: MAKSUD }).includes('maksud'));
  assert.ok(!typesFor('sederhana', {}).includes('dengar'));
  assert.ok(typesFor('sederhana', { online: true }).includes('dengar'));
  const round = makeRound({ seed: 5, level: 'sederhana', scope: [], maksud: null, online: false });
  assert.ok(!round.some((q) => q.type === 'maksud' || q.type === 'dengar'));
});

test('the very short surahs still make a full round', () => {
  for (const no of [103, 108, 110]) {
    assert.ok(surahOf(no).ayat.length <= 3);
    for (const level of LEVELS) assert.equal(makeRound({ seed: no, level, scope: [no], maksud: MAKSUD }).length, ROUND);
  }
});
