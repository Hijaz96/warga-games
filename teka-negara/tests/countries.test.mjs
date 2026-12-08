import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTRIES, CONTINENTS, PART_OF, countryById, flag } from '../js/countries.js';
import { normalise } from '../js/rules.js';

const topo = JSON.parse(readFileSync(new URL('../data/countries-50m.json', import.meta.url)));
const mapNames = new Set(topo.objects.countries.geometries.map((g) => g.properties?.name).filter(Boolean));

test('every country is on the map, once, with a Malay name, a continent and a tier', () => {
  assert.equal(countryById.size, COUNTRIES.length, 'no id twice');
  const continents = new Set(Object.values(CONTINENTS));
  for (const c of COUNTRIES) {
    assert.ok(mapNames.has(c.id), `${c.id} is on the map`);
    assert.ok(c.name, c.id);
    assert.ok(continents.has(c.continent), `${c.id}: ${c.continent}`);
    assert.ok([0, 1, 2, 3].includes(c.tier), `${c.id}: tier ${c.tier}`);
    assert.ok(Array.isArray(c.aka));
  }
  assert.ok(COUNTRIES.length >= 190, `${COUNTRIES.length} countries`);
});

test('the pieces drawn as part of another country are on the map, and that country is a country', () => {
  for (const [piece, whole] of Object.entries(PART_OF)) {
    assert.ok(mapNames.has(piece), piece);
    assert.ok(countryById.has(whole), whole);
  }
});

test('no two countries can be typed the same way', () => {
  const seen = new Map();
  for (const c of COUNTRIES) {
    for (const k of new Set([c.name, c.id, ...c.aka].map(normalise))) {
      assert.ok(!seen.has(k) || seen.get(k) === c.id, `"${k}" names ${seen.get(k)} and ${c.id}`);
      seen.set(k, c.id);
    }
  }
});

test('enough countries in each tier for every level, and every country asked has a capital', () => {
  const tier = (t) => COUNTRIES.filter((c) => c.tier === t);
  assert.ok(tier(1).length >= 40, 'tier 1');
  assert.ok(tier(2).length >= 40, 'tier 2');
  assert.ok(tier(3).length >= 40, 'tier 3');
  for (const c of COUNTRIES) if (c.tier > 0) assert.ok(c.capital, `${c.id} has a capital`);
  assert.equal(countryById.get('Malaysia').tier, 1);
  assert.equal(countryById.get('Singapore').name, 'Singapura');
});

test('every country has its own ISO code, and a flag from it (none for Kosovo)', () => {
  const codes = COUNTRIES.map((c) => c.iso);
  assert.equal(new Set(codes).size, codes.length, 'no code twice');
  for (const c of COUNTRIES) {
    assert.match(c.iso, /^[A-Z]{2}$/, c.id);
    // Current codes only (not ZR, SU, YU…).
    assert.equal(Intl.getCanonicalLocales(`und-${c.iso}`)[0], `und-${c.iso}`, `${c.id}: ${c.iso}`);
  }
  assert.equal(flag('Malaysia'), '🇲🇾');
  assert.equal(flag('United Kingdom'), '🇬🇧');
  assert.equal(flag('Dem. Rep. Congo'), '🇨🇩');
  assert.equal(flag('Kosovo'), '');
  assert.equal(flag('Atlantis'), '');
});
