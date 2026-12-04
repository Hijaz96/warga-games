import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MUST_HAVE, RECALL, TOTAL, SECONDS, PER_DOMAIN, MIN_ANSWER_S, MAX_POINTS, BONUS_FROM, makeTest, dailySeed, answerOf, isRight, normalise,
  pointsFor, penaltyFor, chancesOf, iqEstimate, rankFor, shareBelow, score, MEAN_NET, MIN_NET, IQ_MIN, IQ_MAX,
} from '../js/rules.js';
import { mulberry32 } from '../../shared/rng.js';

test('a test: 20 questions, 2-3-3-3-3-2-2-2 by domain, no pattern twice, the same for the same seed', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const t = makeTest(seed);
    assert.equal(t.length, TOTAL);
    const count = PER_DOMAIN.map(() => 0);
    for (const q of t) count[q.domain] += 1;
    assert.deepEqual(count, PER_DOMAIN);
    assert.equal(new Set(t.map((q) => q.pattern)).size, TOTAL, 'no pattern repeats');
  }
  assert.deepEqual(makeTest(dailySeed('2026-11-30')), makeTest(dailySeed('2026-11-30')));
  assert.notDeepEqual(makeTest(dailySeed('2026-11-30')).map((q) => q.pattern), makeTest(dailySeed('2026-12-01')).map((q) => q.pattern));
});

test('answers are checked for every kind of question', () => {
  const choice = { kind: 'choice', answer: 'Nenek' };
  assert.ok(isRight(choice, answerOf(choice, 'Nenek')));
  assert.ok(!isRight(choice, answerOf(choice, 'Ibu')));
  const input = { kind: 'input', answer: '4821' };
  assert.ok(isRight(input, answerOf(input, ' 48 21 ')));
  const letters = { kind: 'input', answer: 'UTSB' };
  assert.ok(isRight(letters, answerOf(letters, 'u t s b')));
  assert.equal(answerOf(input, '   '), null, 'blank is not an answer');
  const cells = { kind: 'cells', answer: '2,5,11' };
  assert.ok(isRight(cells, answerOf(cells, [11, 2, 5])), 'any order');
  const seq = { kind: 'sequence', answer: '1432' };
  assert.ok(isRight(seq, answerOf(seq, [1, 4, 3, 2])));
  assert.ok(!isRight(seq, answerOf(seq, [1, 4, 2, 3])));
  const search = { kind: 'search', answer: '17' };
  assert.ok(isRight(search, answerOf(search, 17)));
  assert.ok(!isRight(choice, null), 'skipped');
  assert.equal(normalise('a b\tc'), 'ABC');
});

test('points: the net marks, nothing under 50, a time bonus only from 14 correct, never over 220 (arked.sql)', () => {
  assert.equal(pointsFor(0, 0, SECONDS), 0);
  assert.equal(pointsFor(49.4, 6, SECONDS), 0, 'under the minimum');
  assert.equal(pointsFor(MIN_NET, 7, SECONDS), 50);
  assert.equal(pointsFor(130, 13, SECONDS), 130, 'no bonus below 14');
  assert.equal(pointsFor(132.5, BONUS_FROM, 300), 133 + 10);
  assert.equal(pointsFor(200, 20, SECONDS), MAX_POINTS);
  assert.equal(MAX_POINTS, 220);
  for (let c = 0; c <= TOTAL; c++) for (let left = 0; left <= SECONDS; left += 7) assert.ok(pointsFor(c * 10, c, left) <= MAX_POINTS);
});

test('a wrong answer costs 10 / (choices − 1): a guess gains nothing on average, as Langkau', () => {
  const choice = (n) => ({ kind: 'choice', options: Array.from({ length: n }, (_, i) => ({ key: String(i) })) });
  assert.equal(penaltyFor(choice(5)), 2.5);
  assert.equal(penaltyFor(choice(2)), 10);
  assert.equal(penaltyFor({ kind: 'search', search: 4 }), 10 / 15);
  assert.equal(penaltyFor({ kind: 'cells' }), 0);
  for (let seed = 1; seed <= 50; seed++) {
    for (const q of makeTest(seed)) {
      const k = chancesOf(q);
      if (Number.isFinite(k)) assert.ok(Math.abs(10 / k - (1 - 1 / k) * penaltyFor(q)) < 1e-9, 'a guess is worth 0 on average');
    }
  }
});

test('random guessing hardly ever scores: a point or two a test on average (a typical player: about 80)', () => {
  let total = 0, scored = 0;
  const N = 400;
  for (let seed = 1; seed <= N; seed++) {
    const rng = mulberry32(seed * 977);
    const t = makeTest(seed);
    const answers = t.map((q) => {
      const k = chancesOf(q);
      if (q.kind === 'choice') return q.options[Math.floor(rng() * k)].key;
      if (q.kind === 'search') return String(Math.floor(rng() * k));
      return 'x';
    });
    const s = score(t, answers, SECONDS - 30);
    total += s.points;
    if (s.points) scored += 1;
  }
  assert.ok(total / N < 3, `${total / N} a test`);
  assert.ok(scored / N < 0.03, `${scored} of ${N} tests scored`);
});

test('points a second stay under 30 (arked.sql): every answer takes at least 0.6 s', () => {
  for (let c = 1; c <= TOTAL; c++) {
    const seconds = Math.max(1, Math.ceil(c * MIN_ANSWER_S));
    assert.ok(pointsFor(c * 10, c, SECONDS - seconds) / seconds <= 30, `${c} correct in ${seconds} s`);
  }
});

test('the IQ estimate: 100 for a typical score, the usual scale, and its percentile agrees', () => {
  assert.equal(iqEstimate(MEAN_NET * 10, MEAN_NET, 0), 100, 'a typical score is 100');
  // About 12 right and 8 wrong (4–5 options) nets about 10 answers: 100.
  assert.ok(Math.abs(iqEstimate(120 - 8 * 2.8, 12, 0) - 100) <= 1);
  let last = 0;
  for (let c = 0; c <= TOTAL; c++) {
    const iq = iqEstimate(c * 10, c, 0);
    assert.ok(iq >= IQ_MIN && iq <= IQ_MAX);
    assert.ok(iq >= last, 'more right, never lower');
    last = iq;
  }
  assert.equal(iqEstimate(-40, 0, SECONDS), IQ_MIN);
  assert.equal(iqEstimate(200, 20, 0), 133);
  assert.equal(iqEstimate(145, 15, 0), 115, 'one SD above (net 14.5): 115');
  assert.ok(iqEstimate(200, TOTAL, SECONDS) > iqEstimate(200, TOTAL, 0), 'time left counts a little at the top');
  assert.ok(iqEstimate(130, 13, SECONDS) === iqEstimate(130, 13, 0), 'but not below 14 right');
  assert.ok(iqEstimate(100, 12, 0) < iqEstimate(100, 10, 0) + 1, 'the same net, the same estimate');
  // The normal curve: 100 is the middle, 115 about 84%, 130 about 98%.
  assert.ok(Math.abs(shareBelow(100) - 0.5) < 0.001);
  assert.ok(Math.abs(shareBelow(115) - 0.841) < 0.002);
  assert.ok(Math.abs(shareBelow(130) - 0.977) < 0.002);
  assert.equal(rankFor(115).percentile, 'Lebih tinggi daripada sekitar 84% orang');
  assert.equal(rankFor(100).rank, 'Penaakul Seimbang');
  assert.equal(rankFor(131).rank, 'Genius Kampus');
});

test('score: counts by domain, skips are wrong', () => {
  const t = makeTest(7);
  const answers = t.map((q, i) => (i % 2 ? null : q.kind === 'input' ? q.answer.toLowerCase() : q.answer));
  const s = score(t, answers, 120);
  assert.equal(s.correct, 10);
  assert.equal(s.answered, 10);
  assert.equal(s.byDomain.reduce((n, d) => n + d.total, 0), TOTAL);
  assert.equal(s.byDomain.reduce((n, d) => n + d.right, 0), 10);
  assert.equal(s.wrong, 0);
  assert.equal(s.net, 100);
  assert.equal(s.points, 100);
  // A wrong answer costs its share; skips cost nothing.
  const wrongFirst = answers.slice();
  const q0 = t[0];
  wrongFirst[0] = q0.kind === 'choice' ? q0.options.find((o) => o.key !== q0.answer).key : 'X';
  const w = score(t, wrongFirst, 120);
  assert.equal(w.correct, 9);
  assert.equal(w.wrong, 1);
  assert.equal(w.net, Math.round(90 - penaltyFor(q0)));
});

test('the third memory question is any of the other memory tasks, each about as often', () => {
  const count = {};
  const N = 3000;
  for (let seed = 1; seed <= N; seed++) {
    const memory = makeTest(seed).filter((q) => q.domain === 3).map((q) => q.pattern);
    assert.equal(memory.length, 3);
    assert.ok(memory.includes(RECALL) && memory.includes(MUST_HAVE));
    const other = memory.find((n) => n !== RECALL && n !== MUST_HAVE);
    count[other] = (count[other] ?? 0) + 1;
  }
  const kinds = Object.keys(count);
  assert.equal(kinds.length, 9, kinds.join(', '));
  for (const k of kinds) assert.ok(count[k] / N > 0.08 && count[k] / N < 0.15, `${k}: ${count[k]} of ${N}`);
});

test('every test asks for the digit at a position', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    assert.ok(makeTest(seed).some((q) => q.pattern === MUST_HAVE), `seed ${seed}`);
  }
});

test('every test has the word to remember, asked at question 19 or 20, and only there', () => {
  const at = new Set();
  for (let seed = 1; seed <= 2000; seed++) {
    const t = makeTest(seed);
    const i = t.findIndex((q) => q.pattern === RECALL);
    assert.ok(i === TOTAL - 2 || i === TOTAL - 1, `seed ${seed}: at ${i + 1}`);
    assert.equal(t.filter((q) => q.remember).length, 1);
    assert.equal(t[i].answer, t[i].remember);
    at.add(i);
  }
  assert.equal(at.size, 2, 'sometimes 19, sometimes 20');
});
