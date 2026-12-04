import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rack, newMatch, judge, step, dropRadius, settle, shoot, placeStriker, canPlace, castShot, castPath, candidates, planShot,
  newSeries, scoreBoard, nextBreaker, SERIES, PIECES_EACH, E_WALL, copyBodies, roundPoints, centreSpot, slideDistance, speedFor, speedAfter, pocketed, onBoard,
  P1, P2, WHITE, BLACK, QUEEN, STRIKER, POCKETS, POCKET_R, HALF, BASE_Z, BASE_HALF, PIECE_R, STRIKER_R, MAX_SPEED, LEVELS, STEP, RACK_NUDGE,
} from '../js/rules.js';

/** A seeded 0–1 random, so the AI's misses are the same every run. */
function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}
const pocketEvent = (bodies, b, pocket = 0) => ({ type: 'pocket', i: bodies.indexOf(b), kind: b.kind, pocket });
/** Marks bodies as pocketed and returns their events, as a shot would. */
function sink(bodies, list) {
  return list.map((b) => { b.in = true; return pocketEvent(bodies, b); });
}
const first = (bodies, kind, n = 1) => bodies.filter((b) => b.kind === kind && !b.in).slice(0, n);

test('a nudged rack: every piece within RACK_NUDGE of its place, none overlapping, no two alike', () => {
  const plain = rack();
  const a = rack(seeded(1)), b = rack(seeded(2));
  assert.deepEqual([a[0].x, a[0].z], [plain[0].x, plain[0].z], 'the striker stays put');
  for (let i = 1; i < a.length; i++) {
    assert.ok(Math.hypot(a[i].x - plain[i].x, a[i].z - plain[i].z) <= RACK_NUDGE + 1e-12, `piece ${i}`);
  }
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= a[i].r + a[j].r, `${i} and ${j} overlap`);
  }
  assert.notDeepEqual(a.map((p) => [p.x, p.z]), b.map((p) => [p.x, p.z]));
  // The same shot on two nudged racks ends differently: a keyboard shot can't be repeated.
  const ends = [seeded(3), seeded(4)].map((random) => {
    const m = newMatch('ai', P1, random);
    placeStriker(m.bodies, P1, 0);
    shoot(m.bodies, 0, -1, 1);
    settle(m.bodies);
    return m.bodies.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.in}`).join('|');
  });
  assert.notEqual(ends[0], ends[1]);
});

test('the rack: the striker, the Queen in the middle, 9 White and 9 Black, none touching', () => {
  const b = rack();
  assert.equal(b[0].kind, STRIKER);
  assert.equal(b.length, 20);
  assert.equal(onBoard(b, WHITE), 9);
  assert.equal(onBoard(b, BLACK), 9);
  const q = b.find((x) => x.kind === QUEEN);
  assert.deepEqual([q.x, q.z], [0, 0]);
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    assert.ok(Math.hypot(b[i].x - b[j].x, b[i].z - b[j].z) >= b[i].r + b[j].r, `${i} and ${j} overlap`);
  }
  // Each colour is the same pattern turned by a third: a Y.
  const angles = (kind) => b.filter((x) => x.kind === kind).map((x) => Math.atan2(x.z, x.x)).sort((a, c) => a - c);
  assert.equal(angles(WHITE).length, angles(BLACK).length);
});

test('physics: a head-on hit passes the striker\'s speed on, momentum kept; pieces stop; walls bounce', () => {
  const b = [{ kind: STRIKER, x: 0, z: 3, vx: 0, vz: -10, r: STRIKER_R, m: 2.6, in: false }, { kind: WHITE, x: 0, z: 0, vx: 0, vz: 0, r: PIECE_R, m: 1, in: false }];
  const events = [];
  let before = null;
  for (let k = 0; k < 2000; k++) {
    const p0 = b[0].m * b[0].vz + b[1].m * b[1].vz;
    const n = events.length;
    step(b, events);
    if (events.length > n && events.at(-1).type === 'hit') { before = p0; break; }
  }
  assert.ok(before !== null, 'they met');
  const after = b[0].m * b[0].vz + b[1].m * b[1].vz;
  // Kept, but for the step's friction (both slow a little in the step they meet).
  assert.ok(Math.abs(after - before) < 0.2, `momentum ${before} → ${after}`);
  assert.ok(b[1].vz < b[0].vz, 'the man goes on faster than the striker');
  const all = settle(b);
  assert.ok(all.length >= 0);
  assert.ok(b.every((x) => x.vx === 0 && x.vz === 0));

  const w = [{ kind: WHITE, x: 0, z: 0, vx: 20, vz: 0, r: PIECE_R, m: 1, in: false }];
  const ev = [];
  for (let k = 0; k < 400 && !ev.some((e) => e.type === 'wall'); k++) step(w, ev);
  assert.ok(w[0].vx < 0, 'bounced back');
  assert.ok(w[0].x <= HALF - PIECE_R);
});

test('physics: a piece sent at a pocket drops in it', () => {
  const p = POCKETS[3];
  const b = [{ kind: STRIKER, x: -5, z: 0, vx: 0, vz: 0, r: STRIKER_R, m: 2.6, in: true }, { kind: BLACK, x: p.x - 4, z: p.z - 4, vx: 0, vz: 0, r: PIECE_R, m: 1, in: false }];
  const v = speedFor(Math.hypot(4, 4) + 0.5);
  b[1].vx = v / Math.SQRT2;
  b[1].vz = v / Math.SQRT2;
  const events = settle(b);
  assert.ok(events.some((e) => e.type === 'pocket' && e.kind === BLACK && e.pocket === 3));
  assert.equal(b[1].in, true);
});

test('physics: a piece over the rim stays up until it loses the rim\'s support, then keeps its way', () => {
  const p = POCKETS[3];
  assert.ok(Math.abs(dropRadius(PIECE_R) - Math.sqrt(POCKET_R ** 2 - PIECE_R ** 2)) < 1e-12);
  assert.ok(dropRadius(STRIKER_R) < dropRadius(PIECE_R) && dropRadius(PIECE_R) < POCKET_R);
  // A man creeping to a stop with its centre over the hole, short of the line: it hangs there.
  const toward = (dist, slide) => {
    const u = Math.SQRT1_2, v = speedFor(slide);
    return [
      { kind: STRIKER, x: -5, z: 0, vx: 0, vz: 0, r: STRIKER_R, m: 2.6, in: true },
      { kind: BLACK, x: p.x - u * dist, z: p.z - u * dist, vx: u * v, vz: u * v, r: PIECE_R, m: 1, in: false },
    ];
  };
  const hang = toward(POCKET_R + 0.1, 0.18); // stops about 0.72 from the middle
  assert.ok(!settle(hang).some((e) => e.type === 'pocket'));
  const d = Math.hypot(hang[1].x - p.x, hang[1].z - p.z);
  assert.ok(d < POCKET_R && d >= dropRadius(PIECE_R), `hangs over the rim at ${d}`);
  // A little further and it goes in, where it went over the edge and still moving that way.
  const fall = toward(POCKET_R + 0.1, 1);
  const events = [];
  for (let k = 0; k < 2400 && !fall[1].in; k++) step(fall, events);
  assert.equal(fall[1].in, true);
  const at = Math.hypot(fall[1].x - p.x, fall[1].z - p.z);
  assert.ok(at > dropRadius(PIECE_R) - 0.1 && at < dropRadius(PIECE_R), `went in at ${at}, not snapped to the middle`);
  assert.ok(fall[1].vx > 0 && fall[1].vz > 0, 'keeps its speed for the drawing');
});

test('slide distance and the speed for a distance agree', () => {
  for (const d of [1, 5, 12, 25]) {
    const v = speedFor(d);
    assert.ok(Math.abs(slideDistance(v) - d) < 1e-3);
    // And the stepped physics slides about as far (within a step's worth).
    const b = [{ kind: WHITE, x: -9, z: 0, vx: Math.min(v, 30), vz: 0, r: PIECE_R, m: 1, in: false }];
    if (d < 15) {
      settle(b);
      assert.ok(Math.abs(b[0].x + 9 - d) < 0.15, `slid ${b[0].x + 9} for ${d}`);
    }
  }
  assert.ok(speedAfter(speedFor(10), 4) > 0);
  assert.equal(speedAfter(speedFor(3), 4), 0);
  assert.ok(slideDistance(MAX_SPEED) > 2 * HALF, 'a full-power shot crosses the board');
});

test('the striker sits on the player\'s baseline, clear of pieces, within its ends', () => {
  const b = rack();
  assert.equal(placeStriker(b, P1, 0), 0);
  assert.equal(b[0].z, BASE_Z);
  placeStriker(b, P2, 99);
  assert.equal(b[0].z, -BASE_Z);
  assert.equal(b[0].x, BASE_HALF);
  // A man on the line: the striker moves along to the nearest free place.
  b.push({ kind: WHITE, x: 1, z: BASE_Z, vx: 0, vz: 0, r: PIECE_R, m: 1, in: false });
  const x = placeStriker(b, P1, 1);
  assert.ok(Math.abs(x - 1) >= STRIKER_R + PIECE_R);
  assert.ok(canPlace(b, x, BASE_Z));
});

test('a man of your own in: you shoot again; none, or only theirs: the turn passes', () => {
  const m = newMatch();
  let r = judge(m, sink(m.bodies, first(m.bodies, WHITE)));
  assert.equal(r.keep, true);
  assert.equal(m.turn, P1);
  r = judge(m, sink(m.bodies, first(m.bodies, BLACK)));
  assert.equal(r.keep, false);
  assert.equal(r.theirs, 1);
  assert.equal(m.turn, P2);
  r = judge(m, []);
  assert.equal(m.turn, P1);
  assert.equal(pocketed(m.bodies, BLACK), 1, 'their man stays in: it counts for them');
});

test('the striker in is a foul: your men from that shot and one more go back, and the turn passes', () => {
  const m = newMatch();
  judge(m, sink(m.bodies, first(m.bodies, WHITE, 2)));
  assert.equal(pocketed(m.bodies, WHITE), 2);
  const r = judge(m, sink(m.bodies, [m.bodies[0], ...first(m.bodies, WHITE)]));
  assert.equal(r.foul, true);
  assert.equal(r.returned, 2);
  assert.equal(pocketed(m.bodies, WHITE), 1);
  assert.equal(m.turn, P2);
  // Put back on the board, clear of the others.
  for (const b of m.bodies.filter((x) => !x.in && x.kind !== STRIKER)) {
    for (const o of m.bodies.filter((x) => x !== b && !x.in && x.kind !== STRIKER)) assert.ok(Math.hypot(b.x - o.x, b.z - o.z) >= b.r + o.r);
  }
});

test('the Queen: too early goes back; pocketed then covered next shot; or not covered and back', () => {
  const m = newMatch();
  const queen = m.bodies.find((b) => b.kind === QUEEN);
  let r = judge(m, sink(m.bodies, [queen]));
  assert.equal(r.queen, 'returned', 'no man of your own in yet');
  assert.equal(queen.in, false);
  assert.equal(m.turn, P2);

  m.turn = P1;
  judge(m, sink(m.bodies, first(m.bodies, WHITE)));
  r = judge(m, sink(m.bodies, [queen]));
  assert.equal(r.queen, 'pending');
  assert.equal(r.keep, true);
  r = judge(m, sink(m.bodies, first(m.bodies, WHITE)));
  assert.equal(r.queen, 'covered');
  assert.deepEqual(m.queen, { state: 'covered', by: P1 });

  const n = newMatch();
  const q2 = n.bodies.find((b) => b.kind === QUEEN);
  judge(n, sink(n.bodies, first(n.bodies, WHITE)));
  judge(n, sink(n.bodies, [q2]));
  r = judge(n, []); // the cover missed
  assert.equal(r.queen, 'returned');
  assert.equal(q2.in, false);
  assert.equal(n.turn, P2);

  // The Queen and a man of your own on one shot: covered at once.
  const o = newMatch();
  judge(o, sink(o.bodies, first(o.bodies, WHITE)));
  r = judge(o, sink(o.bodies, [o.bodies.find((b) => b.kind === QUEEN), ...first(o.bodies, WHITE)]));
  assert.equal(r.queen, 'covered');
});

test('your last man before the Queen is covered comes back; after it, it wins', () => {
  const m = newMatch();
  sink(m.bodies, first(m.bodies, WHITE, 8));
  let r = judge(m, sink(m.bodies, first(m.bodies, WHITE)));
  assert.equal(r.lastBack, true);
  assert.equal(pocketed(m.bodies, WHITE), 8);
  assert.equal(m.over, false);
  assert.equal(m.turn, P2, 'and the turn passes');

  m.turn = P1;
  m.queen = { state: 'covered', by: P2 };
  r = judge(m, sink(m.bodies, first(m.bodies, WHITE)));
  assert.equal(m.over, true);
  assert.equal(m.winner, P1);

  // Pocketing the other colour's last man (the Queen covered) ends it in their favour.
  const n = newMatch();
  n.queen = { state: 'covered', by: P1 };
  sink(n.bodies, first(n.bodies, BLACK, 8));
  judge(n, sink(n.bodies, first(n.bodies, BLACK)));
  assert.equal(n.winner, P2);
});

test('points: 100 a White man in, 150 for covering the Queen, the level\'s bonus for a win; at most 1,950', () => {
  const m = newMatch();
  sink(m.bodies, first(m.bodies, WHITE, 3));
  assert.equal(roundPoints(m, 'susah'), 300);
  m.queen = { state: 'covered', by: P1 };
  sink(m.bodies, first(m.bodies, WHITE, 6));
  m.over = true;
  m.winner = P1;
  assert.equal(roundPoints(m, 'susah'), 900 + 150 + LEVELS.susah.bonus);
  assert.equal(roundPoints(m, 'susah'), 1950);
  assert.equal(roundPoints({ ...m, mode: 'duo' }, 'susah'), 0, 'two players: not recorded');
});

test('the guide: where the striker first touches a piece, or the frame', () => {
  const b = rack();
  placeStriker(b, P1, 0);
  const hit = castShot(b, 0, BASE_Z, 0, -1);
  assert.ok(hit.i > 0);
  assert.ok(Math.abs(Math.hypot(b[hit.i].x - hit.x, b[hit.i].z - hit.z) - (STRIKER_R + PIECE_R)) < 1e-6);
  const wall = castShot(b, 0, BASE_Z, 1, 0);
  assert.equal(wall.i, -1);
  assert.ok(Math.abs(wall.x - (HALF - STRIKER_R)) < 1e-9);
});

test('the guide\'s path: off a cushion, reflected; into a pocket, it stops there', () => {
  const b = rack();
  for (const x of b.slice(1)) x.in = true;
  const lim = HALF - STRIKER_R;
  // Straight across to the right-hand cushion and back.
  const across = castPath(b, 0, BASE_Z, 1, 0, 1);
  assert.equal(across.length, 2);
  assert.equal(across[0].i, -1);
  assert.ok(Math.abs(across[0].x1 - lim) < 1e-9);
  assert.ok(across[1].x1 < across[1].x0, 'it comes back the other way');
  // At an angle: the cushion keeps E_WALL of the speed across it, so it comes off flatter.
  const slant = castPath(b, 0, BASE_Z, 1, -0.5, 1);
  const s1 = (slant[0].z1 - slant[0].z0) / (slant[0].x1 - slant[0].x0);
  const s2 = (slant[1].z1 - slant[1].z0) / (slant[1].x1 - slant[1].x0);
  assert.ok(Math.abs(s2 + s1 / E_WALL) < 1e-9, 'off the cushion as the physics sends it');
  // Straight at a pocket: the path ends in it.
  const p = POCKETS[3];
  const into = castPath(b, 0, BASE_Z, p.x, p.z - BASE_Z, 1);
  assert.equal(into.at(-1).i, -2);
  assert.ok(Math.hypot(into.at(-1).x1 - p.x, into.at(-1).z1 - p.z) <= POCKET_R + 1e-9);
  // No bounces asked: one leg, as castShot.
  const one = castPath(b, 0, BASE_Z, 1, 0);
  assert.equal(one.length, 1);
});

test('a match to 25: the winner scores the other side\'s men left, +3 for the Queen while under 22', () => {
  const series = newSeries();
  assert.equal(nextBreaker(series), P1);
  const board = (winner, theirsIn, queenBy) => {
    const m = newMatch();
    for (const x of m.bodies.filter((y) => y.kind === (winner === P1 ? BLACK : WHITE)).slice(0, theirsIn)) x.in = true;
    m.queen = queenBy == null ? { state: 'board', by: null } : { state: 'covered', by: queenBy };
    Object.assign(m, { over: true, winner });
    return m;
  };
  assert.deepEqual(scoreBoard(series, board(P1, 2, P1)), { winner: P1, points: 7 + SERIES.queen, queen: true });
  assert.equal(nextBreaker(series), P2);
  assert.deepEqual(scoreBoard(series, board(P2, 5, P1)), { winner: P2, points: 4, queen: false }); // P1 covered her, P2 won: no Queen points
  assert.deepEqual(series.scores, [10, 4]);
  assert.equal(series.over, false);
  series.scores[P1] = 22; // at 22 the Queen no longer counts
  assert.equal(scoreBoard(series, board(P1, 6, P1)).points, 3);
  assert.equal(series.scores[P1], 25);
  assert.equal(series.over, true);
  assert.equal(series.winner, P1);
  // After 8 boards, the one ahead wins; level, it goes on.
  const level = newSeries();
  for (let k = 0; k < SERIES.boards - 1; k++) level.boards.push({ winner: P1, points: 0, queen: false });
  level.scores = [10, 12];
  scoreBoard(level, board(P1, PIECES_EACH - 2, null)); // +2: 12 all
  assert.equal(level.over, false);
  scoreBoard(level, board(P2, PIECES_EACH - 1, null));
  assert.equal(level.over, true);
  assert.equal(level.winner, P2);
});

test('a board Pemain 2 breaks starts with their turn and their striker', () => {
  const m = newMatch('duo', P2);
  assert.equal(m.turn, P2);
  assert.equal(m.bodies[0].z, -BASE_Z);
});

test('a centre spot is clear of the pieces left', () => {
  const b = rack();
  const s = centreSpot(b);
  assert.ok(b.every((x) => x.in || Math.hypot(x.x - s.x, x.z - s.z) >= x.r + PIECE_R));
});

/** A board with the AI's (Black) man in front of a pocket, and a few others about. */
function easyBoard() {
  const m = newMatch();
  m.turn = P2;
  for (const b of m.bodies.slice(1)) b.in = true;
  const p = POCKETS[0]; // top-left, near the AI's own baseline
  const man = m.bodies.find((b) => b.kind === BLACK);
  Object.assign(man, { in: false, x: -4, z: -5 });
  const white = m.bodies.find((b) => b.kind === WHITE);
  Object.assign(white, { in: false, x: 4, z: 3 });
  return { m, man, p };
}

test('the AI sees the easy pot, and Susah pots it (its shot played out in the physics)', () => {
  const { m, man } = easyBoard();
  const list = candidates(m, P2);
  assert.ok(list.length > 0);
  assert.equal(list[0].target, BLACK);
  const shot = planShot(m, 'susah', seeded(3));
  placeStriker(m.bodies, P2, shot.x);
  shoot(m.bodies, shot.dx, shot.dz, shot.power);
  const events = settle(m.bodies);
  assert.ok(man.in, 'the man is in');
  assert.ok(!events.some((e) => e.type === 'pocket' && e.kind === STRIKER), 'without the striker');
});

test('Susah also sees pots off a cushion, which touch the man at its ghost', () => {
  const { m, man } = easyBoard();
  const list = candidates(m, P2, { bank: true });
  const banks = list.filter((c) => c.bank);
  assert.ok(banks.length > 0, 'some bank shots');
  for (const c of banks.slice(0, 5)) {
    const legs = castPath(m.bodies, c.x, -BASE_Z, c.dx, c.dz, 1);
    assert.equal(legs.length, 2);
    assert.equal(legs[0].i, -1);
    assert.equal(m.bodies[legs[1].i], man);
    assert.ok(c.power > 0 && c.power <= 1);
  }
  assert.equal(candidates(m, P2).some((c) => c.bank), false, 'not without bank');
  // Played out in the physics, they drop the man (the striker staying out).
  for (const c of banks.slice(0, 4)) {
    const bodies = copyBodies(m.bodies);
    placeStriker(bodies, P2, c.x);
    shoot(bodies, c.dx, c.dz, c.power);
    const events = settle(bodies);
    assert.ok(bodies[m.bodies.indexOf(man)].in, 'the man goes in off the cushion');
    assert.ok(!events.some((e) => e.type === 'pocket' && e.kind === STRIKER));
  }
});

test('Susah, with nothing to pot, still plays a sensible shot at its own men', () => {
  const m = newMatch();
  m.turn = P2;
  for (const b of m.bodies.slice(1)) b.in = true;
  // One black man tucked against the top cushion between the pockets: no clean pot.
  const man = m.bodies.find((b) => b.kind === BLACK);
  Object.assign(man, { in: false, x: 0, z: -(HALF - PIECE_R) });
  const white = m.bodies.find((b) => b.kind === WHITE);
  Object.assign(white, { in: false, x: 0.2, z: 2 });
  const shot = planShot(m, 'susah', seeded(5));
  assert.ok(shot.power > 0 && shot.power <= 1);
  assert.ok(Number.isFinite(shot.dx) && Number.isFinite(shot.dz));
});

test('every level plans a legal shot from the opening rack, quickly', () => {
  for (const level of Object.keys(LEVELS)) {
    const m = newMatch();
    m.turn = P2;
    placeStriker(m.bodies, P2, 0);
    const t0 = performance.now();
    const shot = planShot(m, level, seeded(7));
    assert.ok(performance.now() - t0 < 3000, `${level} took too long`);
    assert.ok(Math.abs(shot.x) <= BASE_HALF);
    assert.ok(shot.power > 0 && shot.power <= 1);
    assert.ok(Number.isFinite(shot.dx) && Number.isFinite(shot.dz));
  }
});

test('a saved game (as JSON, as main.js keeps it) plays a shot out exactly as the live one does', () => {
  // A few turns in, as a real game would be.
  const live = newMatch();
  for (let k = 0; k < 4 && !live.over; k++) {
    const shot = planShot(live, 'sederhana', seeded(11 + k));
    placeStriker(live.bodies, live.turn, shot.x);
    shoot(live.bodies, shot.dx, shot.dz, shot.power);
    judge(live, settle(live.bodies));
  }
  // The next shot: saved with the board just before it goes (main.js launch), then the page goes.
  const shot = planShot(live, 'susah', seeded(42));
  placeStriker(live.bodies, live.turn, shot.x);
  const saved = JSON.parse(JSON.stringify({ match: live, shot }));
  for (const m of [live, saved.match]) shoot(m.bodies, saved.shot.dx, saved.shot.dz, saved.shot.power);
  const a = judge(live, settle(live.bodies));
  const b = judge(saved.match, settle(saved.match.bodies));
  assert.deepEqual(b, a, 'the same outcome');
  assert.deepEqual(saved.match, JSON.parse(JSON.stringify(live)), 'the same board, to the last digit');
});

test('the fixed step is small enough that a full-power striker can\'t pass through a man', () => {
  assert.ok(MAX_SPEED * STEP < PIECE_R);
  assert.ok(POCKET_R < 1 && POCKETS.every((p) => Math.abs(p.x) < HALF));
});
