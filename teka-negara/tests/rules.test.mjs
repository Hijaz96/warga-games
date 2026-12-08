import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUNDS, ROUND_S, LEVELS, poolFor, dailyCountries, gameCountries, nextSurvival, choicesFor, normalise, findCountry,
  suggestions, capitalHint, hintCost, hintFactor, hintLabel, hintsFor, firstLetter, HINTS, roundPoints, streakFactor, maxGamePoints,
  PAS_AFTER_S,
} from '../js/rules.js';
import { COUNTRIES, countryById } from '../js/countries.js';
import { mulberry32 } from '../../shared/rng.js';

test('levels ask only their tiers, and never a country too small to see', () => {
  for (const level of Object.keys(LEVELS)) {
    for (const c of poolFor(level, 100)) assert.ok(c.tier > 0, `${level}: ${c.id}`);
  }
  assert.ok(poolFor('biasa').every((c) => c.tier <= 2));
  assert.ok(poolFor('sukar').some((c) => c.tier === 3));
  // Survival starts as Biasa does (not with only the best known), then takes all after 15.
  assert.deepEqual(poolFor('survival', 0).map((c) => c.id), poolFor('biasa').map((c) => c.id));
  assert.ok(poolFor('survival', 14).every((c) => c.tier <= 2));
  assert.ok(poolFor('survival', 15).some((c) => c.tier === 3));
});

test('the daily: 10 different countries, the same for a date, different another day', () => {
  const a = dailyCountries('2026-12-04');
  assert.equal(a.length, ROUNDS);
  assert.equal(new Set(a).size, ROUNDS);
  assert.deepEqual(dailyCountries('2026-12-04'), a);
  assert.notDeepEqual(dailyCountries('2026-12-05'), a);
  for (const id of a) assert.ok(countryById.get(id).tier >= 1 && countryById.get(id).tier <= 2);
});

test('a free game leaves out the daily countries', () => {
  const avoid = dailyCountries('2026-12-04');
  for (let seed = 1; seed <= 200; seed++) {
    for (const level of ['mudah', 'biasa', 'sukar']) {
      const g = gameCountries(level, seed, avoid);
      assert.equal(g.length, ROUNDS);
      assert.equal(new Set(g).size, ROUNDS);
      assert.ok(g.every((id) => !avoid.includes(id)), `${level} ${seed}`);
    }
  }
});

test('Survival never asks a country twice and runs through every country', () => {
  const rng = mulberry32(7);
  const asked = [];
  for (;;) {
    const id = nextSurvival(rng, asked, asked.length);
    if (!id) break;
    assert.ok(!asked.includes(id));
    asked.push(id);
  }
  assert.equal(asked.length, poolFor('survival', Infinity).length);
  assert.ok(asked.slice(0, 15).every((id) => countryById.get(id).tier <= 2), 'starts with well-known countries');
});

test('Mudah: four different choices with the answer, from its continent', () => {
  const rng = mulberry32(3);
  for (const c of poolFor('mudah')) {
    const ch = choicesFor(c.id, rng);
    assert.equal(ch.length, 4);
    assert.equal(new Set(ch).size, 4);
    assert.ok(ch.includes(c.id));
    assert.ok(ch.every((id) => countryById.get(id).tier >= 1));
  }
});

test('typed answers: Malay, English, other names, any case or accent', () => {
  assert.equal(normalise('  Côte d’Ivoire! '), 'cote d ivoire');
  assert.equal(findCountry('jepun'), 'Japan');
  assert.equal(findCountry('JAPAN'), 'Japan');
  assert.equal(findCountry('Singapura'), 'Singapore');
  assert.equal(findCountry('burma'), 'Myanmar');
  assert.equal(findCountry('UAE'), 'United Arab Emirates');
  assert.equal(findCountry('Atlantis'), null);
  // The full name only: no slips, no unfinished names.
  assert.equal(findCountry('Filipine'), null);
  assert.equal(findCountry('Jep'), null);
  for (const c of COUNTRIES) assert.equal(findCountry(c.name), c.id, c.name);
});

test('suggestions: names starting with what is typed first, then a word of one', () => {
  assert.deepEqual(suggestions(''), []);
  assert.equal(suggestions('malay')[0], 'Malaysia');
  assert.deepEqual(suggestions('mala', 2), ['Malawi', 'Malaysia']);
  assert.ok(suggestions('korea').includes('South Korea') && suggestions('korea').includes('North Korea'));
  assert.ok(suggestions('selatan').includes('South Korea'), 'a later word');
  assert.ok(suggestions('a', 3).length <= 3);
});

test('Ibu Negara: the continent and the capital, unless the capital gives the name away', () => {
  assert.deepEqual(capitalHint('Malaysia'), { continent: 'Asia', capital: 'Kuala Lumpur' });
  for (const id of ['Singapore', 'Kuwait', 'Mexico', 'Panama', 'Djibouti']) assert.equal(capitalHint(id).capital, null, id);
  assert.equal(capitalHint('Dem. Rep. Congo').capital, 'Kinshasa');
});

test('hints: Zoom Keluar 10 off the score; Huruf Pertama × 0.6, Bendera and Ibu Negara × 0.5, multiplied', () => {
  assert.deepEqual(Object.keys(HINTS), ['zoom', 'huruf', 'bendera', 'ibu']);
  assert.equal(hintCost([]), 0);
  assert.equal(hintCost(new Set(['zoom', 'ibu', 'bendera', 'huruf'])), 10);
  assert.equal(hintFactor([]), 1);
  assert.equal(hintFactor(['zoom']), 1);
  assert.equal(hintFactor(['huruf', 'bendera', 'ibu']), 0.15);
  assert.deepEqual(Object.keys(HINTS).map(hintLabel), ['−10 mata', '−40%', '−50%', '−50%']);
  const p = (hints) => roundPoints({ level: 'biasa', named: true, secondsLeft: ROUND_S, hints }).points;
  assert.equal(p(new Set(['ibu'])), 500);
  assert.equal(p(['bendera']), 500);
  assert.equal(p(['huruf']), 600);
  assert.equal(p(['huruf', 'bendera', 'ibu']), 150);
  assert.equal(roundPoints({ level: 'biasa', named: true, secondsLeft: ROUND_S, wrong: 1, streak: 5, hints: ['ibu'] }).points, 450);
  assert.equal(roundPoints({ level: 'biasa', named: false, secondsLeft: 9, hints: ['ibu'] }).points, 0);
});

test('every hint in Biasa, Sukar and Survival; no Bendera in Mudah (its choices show their flags)', () => {
  for (const level of ['biasa', 'sukar', 'survival']) assert.deepEqual(hintsFor(level), ['zoom', 'huruf', 'bendera', 'ibu'], level);
  assert.deepEqual(hintsFor('mudah'), ['zoom', 'huruf', 'ibu']);
});

test('Huruf Pertama: the first letter of the Malay name', () => {
  assert.equal(firstLetter('Malaysia'), 'M');
  assert.equal(firstLetter('Germany'), 'J'); // Jerman
  for (const c of COUNTRIES) assert.match(firstLetter(c.id), /^[A-Z]$/, c.id);
});

test('Sempadan negara is only a look: the same points with the borders shown', () => {
  const p = (o) => roundPoints({ level: 'biasa', named: true, secondsLeft: ROUND_S, ...o }).points;
  assert.equal(p({ borders: true }), p({}));
  assert.equal(p({ borders: true, hints: ['ibu'] }), 500);
});

test('Pas waits for part of the clock', () => {
  assert.ok(PAS_AFTER_S > 0 && PAS_AFTER_S < ROUND_S);
});


test('points: 400 + up to 600 for time, × try, × level, × run; nothing when missed', () => {
  const p = (o) => roundPoints({ level: 'biasa', named: true, secondsLeft: ROUND_S, ...o }).points;
  assert.equal(p({}), 1000);
  assert.equal(p({ secondsLeft: 0 }), 400);
  assert.equal(p({ secondsLeft: ROUND_S / 2 }), 700);
  assert.equal(p({ wrong: 1 }), 600);
  assert.equal(p({ wrong: 2 }), 300);
  assert.equal(p({ level: 'mudah' }), 350);
  assert.equal(p({ level: 'sukar' }), 1500);
  assert.equal(p({ streak: 3 }), 1300);
  assert.equal(p({ streak: 99 }), 1500);
  assert.equal(p({ level: 'sukar', streak: 9 }), 2250);
  assert.equal(roundPoints({ level: 'sukar', named: false, secondsLeft: ROUND_S }).points, 0);
  assert.equal(streakFactor(0), 1);
  assert.equal(streakFactor(5), 1.5);
});

test('a game is worth at most: Sukar 20,250, Biasa 13,500, Mudah 4,725', () => {
  assert.equal(maxGamePoints('sukar'), 20250);
  assert.equal(maxGamePoints('biasa'), 13500);
  assert.equal(maxGamePoints('mudah'), 4725);
  // Survival, every country at once in one run: within the board's limit (arked.sql: 300,000).
  assert.ok(maxGamePoints('survival', poolFor('survival', Infinity).length) <= 300000);
});
