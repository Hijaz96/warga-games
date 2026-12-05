// The teacher's lines: every moment has a few ways to say it, every kind of question and grade has
// its lines, and the blanks get filled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, GURU, say } from '../js/lines.js';
import { TYPES } from '../js/bank.js';
import { GRADES } from '../js/rules.js';

const KNOWN = new Set(['saya', 'nama', 'surah', 'n']);

function* lists(node, path = []) {
  if (Array.isArray(node)) yield [path.join('.'), node];
  else for (const [k, v] of Object.entries(node)) yield* lists(v, [...path, k]);
}

test('every moment has at least two ways to say it, with only known blanks', () => {
  for (const [path, list] of lists(LINES)) {
    assert.ok(list.length >= 2, path);
    for (const line of list) {
      assert.ok(line.trim(), path);
      for (const [, name] of line.matchAll(/\{(\w+)\}/g)) assert.ok(KNOWN.has(name), `${path}: {${name}}`);
    }
  }
});

test('a line for every kind of question and every grade', () => {
  for (const kind of Object.keys(TYPES)) assert.ok(LINES.ask[kind], kind);
  for (const g of GRADES) assert.ok(LINES.tamat[g.key], g.key);
});

test('say fills the blanks and leaves unknown ones', () => {
  assert.equal(say(['Surah {surah}, {n} ayat'], { surah: 'Al-Fil', n: 5 }), 'Surah Al-Fil, 5 ayat');
  assert.equal(say(['{saya} dengar'], {}), '{saya} dengar');
  assert.equal(say(['a', 'b'], {}, () => 0.99), 'b');
  assert.equal(GURU.ustazah.saya, 'Ustazah');
});
