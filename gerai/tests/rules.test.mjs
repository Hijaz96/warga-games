import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, createSpawner, step, add, bin, serve, nextLevel, end, matches, pointsFor, menuAt, ordersFrom, orderSize,
  timeLeft, countdownText, secondsLeft, maxOrderPoints, emptyTray,
  DT, SLOTS, LIVES, LEVELS, LEVEL_TIME, BATCH, PATIENCE, WRONG_PENALTY, QUEUE_PACE, ITEM_POINTS, TIME_BONUS, STATIONS,
  MAX_POINTS, MAX_POINTS_PER_SECOND, DAILY_LIVES, DAILY_LEVELS, DAILY_GAP, dailyLevel,
} from '../js/rules.js';

/** A game with no customers of its own, at a level: the test seats whoever it wants. */
function quiet(level = LEVELS.length - 1) {
  const g = createGame({ seed: 1 });
  for (let i = 0; i < level; i++) {
    g.stage = 'clear';
    nextLevel(g);
  }
  // Nobody comes, but the level isn't "everyone done" either: one customer is always still to come.
  g.spawner = { peek: () => 1e9, next: () => null };
  return g;
}
const customer = (order, over = {}) => ({ id: 1, kind: 'pelajar', trait: null, look: 0, at: 0, wait: 0, order, ...over });
const plain = { nasi: true, lauk: [], air: null };
const run = (g, seconds) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...step(g));
  return events;
};
/** Serves `n` plain-plate customers at once. */
function serveMany(g, n) {
  for (let i = 0; i < n; i++) {
    g.counter[0] = customer(plain, { id: 100 + i });
    add(g, 'nasi');
    assert.equal(serve(g, 0).result, 'serve');
  }
}

test('ten levels of 30 seconds, with the customers, menu, order sizes and trouble asked for', () => {
  assert.equal(LEVELS.length, 10);
  assert.equal(LEVEL_TIME, 30);
  assert.deepEqual(LEVELS.map((l) => l.count), [20, 22, 24, 26, 28, 30, 32, 34, 35, 35]);
  assert.deepEqual(LEVELS.map((l) => l.target), [15, 14, 13, 12, 11, 10, 9, 8, 7, 7]);
  assert.deepEqual(menuAt(0), ['nasi', 'sirap']);
  assert.deepEqual(LEVELS.map((l) => l.adds.join()), ['nasi,sirap', 'telur', '', 'teh', '', 'rendang', '', 'ayam', '', '']);
  assert.deepEqual([...menuAt(9)].sort(), [...STATIONS].sort(), 'the whole menu by the end');
  assert.deepEqual(LEVELS.map((l) => `${Math.min(...l.sizes)}-${Math.max(...l.sizes)}`),
    ['1-1', '1-2', '1-2', '1-2', '2-3', '2-3', '2-4', '2-4', '3-5', '3-5']);
  assert.deepEqual(LEVELS.map((l) => l.scam), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3]);
  assert.deepEqual(LEVELS.map((l) => l.baran), [0, 0, 1, 1, 2, 2, 2, 3, 3, 3]);
  for (const l of LEVELS) assert.ok(l.target > 0 && l.target <= l.count - l.scam);
});

test('the countdown shows whole seconds, rounded up', () => {
  assert.equal(countdownText(30), '0:30');
  assert.equal(countdownText(29.5), '0:30');
  assert.equal(countdownText(0), '0:00');
  const g = quiet(0);
  run(g, 1);
  assert.ok(Math.abs(timeLeft(g) - 29) < 1e-6);
});

test('orders from a menu: lauk only on a plate, every order has something', () => {
  const all = ordersFrom(menuAt(9));
  assert.equal(all.length, 8 * 3 + 2, 'a plate with any lauk and any drink or none, or a drink alone');
  for (const o of all) {
    assert.ok(o.nasi || o.air);
    if (o.lauk.length) assert.ok(o.nasi);
  }
});

test('each level brings its customers over 11 seconds, asking only for its menu at its sizes', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const L = LEVELS[level];
    const take = (seed) => { const s = createSpawner(seed, level); const out = []; while (s.peek() < Infinity) out.push(s.next()); return out; };
    const list = take(42);
    assert.deepEqual(list, take(42), 'the same for a seed');
    assert.notDeepEqual(list, take(43));
    assert.equal(list.length, L.count);
    assert.ok(list.at(-1).at < LEVEL_TIME - 2, `level ${level + 1}: the last comes at ${list.at(-1).at.toFixed(1)} s`);
    assert.equal(list.filter((c) => c.trait === 'scam').length, L.scam);
    assert.equal(list.filter((c) => c.trait === 'baran').length, L.baran);
    assert.ok(!list[0].trait && !list[1].trait, 'the first two are ordinary');
    const menu = menuAt(level);
    for (const c of list) {
      assert.ok(L.sizes.includes(orderSize(c.order)), `level ${level + 1}: size ${orderSize(c.order)}`);
      for (const k of [c.order.nasi && 'nasi', ...c.order.lauk, c.order.air].filter(Boolean)) assert.ok(menu.includes(k));
    }
  }
});

test('a station not on the level\'s menu yet is locked', () => {
  const g = quiet(0);
  assert.equal(add(g, 'telur'), 'locked');
  assert.equal(add(g, 'teh'), 'locked');
  assert.equal(add(g, 'sirap'), 'add');
  assert.equal(add(g, 'nasi'), 'add');
});

test('a lauk puts a plate down first; tapping again takes it off; all three lauk fit', () => {
  const g = quiet();
  assert.equal(add(g, 'ayam'), 'add');
  assert.deepEqual(g.tray, { nasi: true, lauk: ['ayam'], air: null });
  add(g, 'telur');
  add(g, 'rendang');
  assert.deepEqual(g.tray.lauk, ['telur', 'rendang', 'ayam'], 'always in the shown order');
  assert.equal(add(g, 'telur'), 'remove');
  const before = g.stock.ayam;
  assert.equal(add(g, 'nasi'), 'remove');
  assert.deepEqual(g.tray, emptyTray());
  assert.equal(g.stock.ayam, before + 1, 'the ayam went back');
});

test('a drink: the same one comes off, another replaces it', () => {
  const g = quiet();
  add(g, 'teh');
  assert.equal(add(g, 'sirap'), 'add');
  assert.equal(g.stock.teh, BATCH.teh.start, 'the teh went back');
  assert.equal(add(g, 'sirap'), 'remove');
  assert.equal(g.tray.nasi, false);
});

test('ayam runs out; tapping the empty station fries a batch, which takes its time', () => {
  const g = quiet();
  g.stock.ayam = 0;
  assert.equal(add(g, 'ayam'), 'batch');
  assert.equal(add(g, 'ayam'), 'busy');
  assert.ok(!run(g, BATCH.ayam.seconds - 0.1).some((e) => e.type === 'ready'));
  assert.ok(run(g, 0.2).some((e) => e.type === 'ready' && e.item === 'ayam'));
  assert.equal(g.stock.ayam, BATCH.ayam.makes);
});

test('the bin empties the tray, and what came from the batches is gone', () => {
  const g = quiet();
  assert.equal(bin(g), 'none');
  add(g, 'ayam');
  add(g, 'teh');
  assert.equal(bin(g), 'bin');
  assert.deepEqual(g.tray, emptyTray());
  assert.equal(g.stock.ayam, BATCH.ayam.start - 1);
});

test('the right order is paid for and the customer goes; the wrong one costs patience and a life', () => {
  const g = quiet();
  g.counter[2] = customer({ nasi: true, lauk: ['telur'], air: 'sirap' });
  assert.equal(serve(g, 2).result, 'none', 'empty tray');
  add(g, 'telur');
  assert.equal(serve(g, 2).result, 'wrong');
  assert.equal(g.counter[2].wait, WRONG_PENALTY);
  assert.equal(g.lives, LIVES - 1);
  assert.deepEqual(g.tray, { nasi: true, lauk: ['telur'], air: null }, 'the tray stays');
  add(g, 'sirap');
  const ok = serve(g, 2);
  assert.equal(ok.result, 'serve');
  assert.equal(g.counter[2], null);
  assert.equal(g.score, ok.points);
  assert.equal(g.levelServed, 1);
});

test('a scammer grabs any tray and runs without paying; left alone, wanders off at no cost', () => {
  const g = quiet();
  g.counter[0] = customer(plain, { trait: 'scam' });
  add(g, 'nasi');
  const r = serve(g, 0);
  assert.equal(r.result, 'scam');
  assert.equal(g.counter[0], null);
  assert.deepEqual(g.tray, emptyTray(), 'the food is gone');
  assert.equal(g.score, 0);
  assert.equal(g.levelServed, 0, 'not counted towards the target');
  assert.equal(g.scammed, 1);
  g.counter[1] = customer(plain, { trait: 'scam' });
  const events = run(g, PATIENCE.scam + DT);
  assert.ok(events.some((e) => e.type === 'wander'));
  assert.equal(g.counter[1], null);
  assert.equal(g.lives, LIVES, 'no life lost');
});

test('an orang baran waits only 6 seconds, then storms off, costing a life', () => {
  const g = quiet();
  g.counter[0] = customer(plain, { trait: 'baran' });
  g.counter[1] = customer(plain, { id: 2 });
  assert.equal(secondsLeft(g.counter[0]), PATIENCE.baran);
  const events = run(g, PATIENCE.baran + DT);
  assert.ok(events.some((e) => e.type === 'angry' && e.slot === 0));
  assert.equal(g.lives, LIVES - 1);
  assert.ok(g.counter[1], 'an ordinary customer waits longer');
  assert.equal(secondsLeft(g.counter[1]), PATIENCE.normal - PATIENCE.baran);
});

test('an ordinary customer waits 15 seconds, then walks off at no cost', () => {
  const g = quiet();
  g.counter[0] = customer(plain);
  assert.equal(secondsLeft(g.counter[0]), 15);
  const events = run(g, PATIENCE.normal + DT);
  assert.ok(events.some((e) => e.type === 'wander' && e.slot === 0));
  assert.ok(!events.some((e) => e.type === 'angry'));
  assert.equal(g.counter[0], null);
  assert.equal(g.lives, LIVES, 'no life lost');
});

test('five wrong orders end the game', () => {
  const g = quiet();
  g.counter[0] = customer({ nasi: true, lauk: ['telur'], air: null });
  add(g, 'sirap');
  for (let i = 0; i < LIVES; i++) {
    g.counter[0].wait = 0;
    assert.equal(serve(g, 0).result, 'wrong');
  }
  assert.equal(g.lives, 0);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'lives');
});

test('points: 10 an item, up to double for no waiting, so bigger orders are worth more', () => {
  const two = { nasi: true, lauk: ['rendang'], air: null };
  const five = { nasi: true, lauk: ['telur', 'rendang', 'ayam'], air: 'teh' };
  assert.equal(pointsFor(customer(two)), 2 * ITEM_POINTS * 2);
  assert.equal(pointsFor(customer(two, { wait: PATIENCE.normal / 2 })), 30, 'half the patience left');
  assert.equal(pointsFor(customer(five)), 100);
  assert.equal(maxOrderPoints(9), 100);
});

test('five walk-offs end the game', () => {
  const g = quiet();
  for (let i = 0; i < SLOTS; i++) g.counter[i] = customer(plain, { id: 10 + i, trait: 'baran', wait: 5 });
  g.queue.push(customer(plain, { id: 20, trait: 'baran', wait: 5.9 }));
  run(g, 2.5);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'lives');
});

test('the queue fills the counter from the left, and waits at half pace', () => {
  const g = quiet();
  for (let i = 0; i < SLOTS + 2; i++) g.queue.push(customer(plain, { id: i + 1 }));
  run(g, 1);
  assert.deepEqual(g.counter.map((c) => c.id), [1, 2, 3, 4]);
  assert.ok(Math.abs(g.queue[0].wait - QUEUE_PACE) < 1e-6);
});

test('at the time limit, the target met clears the level; the next starts fresh, lives full again', () => {
  const g = quiet(0);
  g.lives = 2;
  run(g, 5);
  serveMany(g, LEVELS[0].target + 2);
  assert.equal(g.stage, 'play', 'serving more than the target goes on until the time is up');
  g.queue.push(customer(plain, { id: 77 }));
  const events = run(g, LEVEL_TIME - 5);
  assert.ok(events.some((e) => e.type === 'clear'));
  assert.equal(g.stage, 'clear');
  assert.equal(g.bonus, 0, 'no time left over');
  assert.equal(g.levelServed, LEVELS[0].target + 2);
  const t = g.t;
  run(g, 5);
  assert.equal(g.t, t, 'the clock stops between levels');
  assert.equal(nextLevel(g), true);
  assert.equal(g.level, 1);
  assert.equal(timeLeft(g), LEVEL_TIME);
  assert.deepEqual(g.queue, [], 'the last level\'s customers are gone');
  assert.equal(g.levelServed, 0);
  assert.equal(g.lives, LIVES, 'every level starts with all its lives');
});

test('at the time limit, short of the target, the game ends', () => {
  const g = quiet(0);
  serveMany(g, LEVELS[0].target - 1);
  const events = run(g, LEVEL_TIME);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'time');
  assert.equal(events.filter((e) => e.type === 'over').length, 1);
});

test('everyone done early ends the level then, with a bonus for the seconds left', () => {
  const g = createGame({ seed: 5 });
  // Serve each customer the moment they sit down.
  while (g.stage === 'play') {
    step(g);
    for (let i = 0; i < SLOTS; i++) {
      const c = g.counter[i];
      if (c) { g.tray = { ...c.order, lauk: [...c.order.lauk] }; serve(g, i); }
    }
  }
  assert.equal(g.stage, 'clear');
  assert.equal(g.levelServed, LEVELS[0].count);
  assert.ok(g.levelT < LEVEL_TIME);
  assert.equal(g.bonus, Math.floor(LEVEL_TIME - g.levelT) * TIME_BONUS);
});

test('clearing level 10 wins the game', () => {
  const g = quiet(9);
  serveMany(g, LEVELS[9].target);
  const events = run(g, LEVEL_TIME);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'win');
  assert.deepEqual(events.filter((e) => ['clear', 'over'].includes(e.type)).map((e) => e.type), ['clear', 'over']);
  assert.equal(nextLevel(g), false);
  end(g, 'quit');
  assert.equal(g.reason, 'win', 'an ended game stays as it ended');
});

/**
 * The server's limits (hub supabase/arked.sql): a bot that serves every paying customer the
 * moment they arrive, with no time to build a tray, never passes MAX_POINTS, and stays under
 * MAX_POINTS_PER_SECOND × seconds at every moment.
 */
test('even serving everyone instantly stays within the server\'s limits', () => {
  for (const seed of [1, 2, 3, 99, 2026, 31337]) {
    const g = createGame({ seed });
    while (!g.over) {
      if (g.stage === 'clear') nextLevel(g);
      step(g);
      for (let i = 0; i < SLOTS && !g.over && g.stage === 'play'; i++) {
        const c = g.counter[i];
        if (!c || c.trait === 'scam') continue;
        g.tray = { ...c.order, lauk: [...c.order.lauk] };
        assert.equal(serve(g, i).result, 'serve');
      }
      assert.ok(g.score <= MAX_POINTS_PER_SECOND * Math.max(1, Math.ceil(g.t)), `seed ${seed}: ${g.score} at ${g.t.toFixed(1)} s`);
    }
    assert.equal(g.reason, 'win');
    assert.ok(g.score <= MAX_POINTS, `seed ${seed}: ${g.score} > ${MAX_POINTS}`);
  }
});

test('nobody playing: level 1 ends at 30 seconds, short of its target', () => {
  const g = createGame({ seed: 3 });
  while (!g.over) step(g);
  assert.equal(g.reason, 'time');
  assert.equal(g.level, 0);
  assert.ok(Math.abs(g.t - LEVEL_TIME) < 0.05);
});

test('matches needs exactly the order, lauk in any order', () => {
  const order = { nasi: true, lauk: ['telur', 'ayam'], air: null };
  assert.ok(matches(order, { nasi: true, lauk: ['ayam', 'telur'], air: null }));
  assert.ok(!matches(order, { nasi: true, lauk: ['telur'], air: null }));
});

// ---------- Cabaran Harian ----------

/** Serves every customer at the counter the moment they come, with no time to build a tray. */
function serveAll(g) {
  for (let i = 0; i < SLOTS && !g.over && g.stage === 'play'; i++) {
    const c = g.counter[i];
    if (!c || c.trait === 'scam') continue;
    g.tray = { ...c.order, lauk: [...c.order.lauk] };
    assert.equal(serve(g, i).result, 'serve');
  }
}

test('Cabaran Harian: one of levels 4 to 8 from the day\'s seed, the same for everyone, with three lives', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const g = createGame({ seed, daily: true });
    assert.equal(g.level, dailyLevel(seed));
    assert.equal(createGame({ seed, daily: true }).level, g.level, 'same seed, same level');
    assert.equal(g.lives, DAILY_LIVES);
    assert.equal(DAILY_LIVES, 3);
    seen.add(g.level);
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), DAILY_LEVELS, 'each of them comes up some day');
  assert.deepEqual(DAILY_LEVELS, [3, 4, 5, 6, 7]);
});

test('Cabaran Harian: customers keep coming for the whole 30 seconds, with orang baran at the level\'s rate', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const sp = createSpawner(5, level, { endless: true });
    const list = [];
    while (sp.peek() !== Infinity) list.push(sp.next());
    assert.ok(list.length > LEVEL_TIME / DAILY_GAP * 0.8, `level ${level + 1}: ${list.length} came`);
    assert.ok(list.at(-1).at > LEVEL_TIME - 2 * DAILY_GAP, 'still coming near the end');
    assert.ok(list.every((c) => c.at < LEVEL_TIME));
    assert.ok(list.slice(0, 2).every((c) => !c.trait), 'never the first two');
    if (!LEVELS[level].baran) assert.ok(list.every((c) => c.trait !== 'baran'));
  }
});

test('Cabaran Harian: no target; at 30 seconds it ends, the more served the higher the score', () => {
  const quietDay = createGame({ seed: 7, daily: true });
  const events = [];
  while (!quietDay.over) events.push(...step(quietDay));
  assert.equal(quietDay.reason, 'done', 'nobody serving still lasts the time: no target to miss');
  assert.ok(!events.some((e) => e.type === 'clear'));
  assert.ok(Math.abs(quietDay.t - LEVEL_TIME) < 0.05);
  assert.equal(nextLevel(quietDay), false);

  const busy = createGame({ seed: 7, daily: true });
  while (!busy.over) {
    step(busy);
    serveAll(busy);
  }
  assert.equal(busy.reason, 'done');
  assert.ok(busy.served > LEVELS[busy.level].count, `${busy.served} served, more than the level's usual ${LEVELS[busy.level].count}`);
  assert.ok(busy.score > 0);
});

test('Cabaran Harian: a wrong order is forgiven twice; the third ends it', () => {
  const g = createGame({ seed: 7, daily: true });
  while (!g.counter[0]) step(g);
  const c = g.counter[0];
  g.tray = c.order.air ? { nasi: true, lauk: [], air: null } : { nasi: false, lauk: [], air: 'sirap' };
  if (matches(c.order, g.tray)) g.tray = { nasi: true, lauk: [], air: 'sirap' };
  for (let left = DAILY_LIVES - 1; left > 0; left--) {
    assert.equal(serve(g, 0).result, 'wrong');
    assert.equal(g.lives, left);
    assert.equal(g.over, false);
  }
  assert.equal(serve(g, 0).result, 'wrong');
  assert.equal(g.lives, 0);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'lives');
});

test('Cabaran Harian: even serving everyone instantly stays within the server\'s limits', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const g = createGame({ seed, daily: true });
    while (!g.over) {
      step(g);
      serveAll(g);
      assert.ok(g.score <= MAX_POINTS_PER_SECOND * Math.max(1, Math.ceil(g.t)), `seed ${seed}: ${g.score} at ${g.t.toFixed(1)} s`);
    }
    assert.ok(g.score <= MAX_POINTS);
  }
});
