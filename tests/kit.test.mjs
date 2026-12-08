// The shared kit (shared/, see shared/README.md): what every game relies on, kept in step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GAMES, UNSCORED, analyse } from '../tools/preload.mjs';

const SHARED = new URL('../shared/', import.meta.url);

const SCORED = GAMES.filter((g) => !UNSCORED.includes(g));

test('every game uses the shared Papan Markah (shared/board.js), not a copy of its own', () => {
  for (const game of SCORED) {
    const { modules } = analyse(game);
    assert.ok(modules.some((m) => m.endsWith('/shared/board.js')), `${game} does not load shared/board.js`);
    for (const m of modules.filter((f) => !f.includes('/shared/'))) {
      const src = readFileSync(m, 'utf8');
      assert.ok(!/function (setTab|loadTab|boardMessage)\(/.test(src), `${game}: ${m} still has its own board code`);
    }
  }
});

test('every game page has the markup shared/board.js drives', () => {
  for (const game of SCORED) {
    const { html } = analyse(game);
    for (const need of ['id="screen-board"', 'id="lb-body"', 'id="board-sub"', 'id="btn-board-refresh"', 'data-tab="daily"', 'data-tab="alltime"', 'data-tab="campus"']) {
      assert.ok(html.includes(need), `${game}/index.html lacks ${need}`);
    }
  }
});

test('the kit is self-contained: shared modules import only from shared/ (a game on any host can copy it)', () => {
  for (const file of readdirSync(SHARED).filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(new URL(file, SHARED), 'utf8');
    for (const [, spec] of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g)) {
      assert.ok(spec.startsWith('./'), `shared/${file} imports ${spec} (outside the kit)`);
    }
    for (const [, spec] of src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      assert.ok(spec.startsWith('./'), `shared/${file} loads ${spec} (outside the kit)`);
    }
  }
});

// The files the hub and every game share must be the same in both repos (the hub sits beside
// this repo as ../arked when both are checked out; elsewhere this is skipped).
test('the shared files are the same as the hub\'s copies', (t) => {
  const HUB = new URL('../../arked/js/', import.meta.url);
  let hub;
  try { hub = readdirSync(HUB); } catch { return t.skip('the hub repo is not checked out beside this one'); }
  for (const file of ['account.js', 'appswarga.js', 'shared-store.js', 'uuid.js', 'config.js']) {
    if (!hub.includes(file)) continue;
    assert.equal(readFileSync(new URL(file, SHARED), 'utf8'), readFileSync(new URL(file, HUB), 'utf8'), `shared/${file} differs from the hub's js/${file}`);
  }
});
