// Karom: the board, the physics, the rules and the AI. No page code here, so all of it runs (and
// is tested) in Node; js/scene.js draws it and js/main.js runs the match.
//
// The board is seen from above: x across, z towards Pemain 1 (the bottom of the screen). Units
// follow a real board (a 74 cm playing surface is 20 units: 1 unit is 3.7 cm), with the pockets a
// little more generous than a real board's, for a phone.

export const HALF = 10; // the playing surface is 20 × 20
export const PIECE_R = 0.45; // a carrom man: 3.3 cm across
export const STRIKER_R = 0.58; // the striker: 4.3 cm
export const POCKET_R = 0.8; // a corner pocket (generous: a real one is 0.6)
/**
 * How close to a pocket's middle a piece of radius r must come to fall in. Over the hole, a flat
 * disc rests on the board round the rim: it stays up while its centre is on the board's side of
 * the line joining the two points where its edge crosses the rim, and tips in once it passes it.
 * That line is sqrt(R² − r²) from the middle (a man 0.66, the striker 0.55), so a piece can
 * stop hanging over the edge without going in.
 */
export const dropRadius = (r) => Math.sqrt(POCKET_R * POCKET_R - r * r);
export const POCKET_AT = HALF - 0.8; // each pocket's centre, ±POCKET_AT on both axes
export const POCKETS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({ x: sx * POCKET_AT, z: sz * POCKET_AT }));
export const BASE_Z = 7.2; // the baselines, ±BASE_Z from the centre
export const BASE_HALF = 5.9; // the striker's centre stays within ±BASE_HALF along its baseline
export const BAND = STRIKER_R; // the baseline's two lines are ±BAND either side of it
export const MAX_SPEED = 30; // a full-power shot, units a second
export const STEP = 1 / 240; // the physics' fixed step

const MASS = { piece: 1, striker: 2.6 }; // a striker (15 g) is heavier than a man (5.5 g)
const DECEL = 1.6; // sliding friction on a powdered board, units/s²
const DRAG = 0.85; // and a little more the faster it goes, 1/s
const E_PIECE = 0.9; // bounce between pieces
export const E_WALL = 0.72; // bounce off the frame: the speed across it kept
const REST = 0.03; // slower than this, a piece stops

export const WHITE = 'white', BLACK = 'black', QUEEN = 'queen', STRIKER = 'striker';
export const P1 = 0, P2 = 1; // Pemain 1 plays White from the bottom; Pemain 2 (or the AI) Black from the top
export const COLOUR = [WHITE, BLACK];
export const PIECES_EACH = 9;

/**
 * The AI's levels: how close it aims, how many of its shots it plays out first, and the win bonus.
 * Susah also plays off the cushions (bank) and thinks about what it leaves the other side (safe).
 */
export const LEVELS = {
  mudah: { name: 'Mudah', bonus: 200, jitter: 0.06, power: 0.15, tries: 0, pick: 3, bank: false, safe: false },
  sederhana: { name: 'Sederhana', bonus: 500, jitter: 0.025, power: 0.07, tries: 6, pick: 1, bank: false, safe: false },
  susah: { name: 'Susah', bonus: 900, jitter: 0.008, power: 0.03, tries: 18, pick: 1, bank: true, safe: true },
};
export const POINTS = { piece: 100, queen: 150 };

// ---------- the board ----------

function body(kind, x, z) {
  const striker = kind === STRIKER;
  return { kind, x, z, vx: 0, vz: 0, r: striker ? STRIKER_R : PIECE_R, m: striker ? MASS.striker : MASS.piece, in: false };
}

/**
 * How far (at most) each piece of a new rack is nudged from its place: about 0.3 mm on a real
 * board, too little to see, but the physics is exact, so without it every board started the
 * same and a shot set with the keyboard's fixed steps played out the same every time (a whole
 * opening could be worked out once and repeated). With it, no two boards play out alike. The
 * pieces sit 0.02 apart, so two nudges together can't make them overlap.
 */
export const RACK_NUDGE = 0.009;

/**
 * The opening rack: the Queen in the middle, six men round her and twelve round them, touching,
 * White and Black in a pattern that turns by a third (each colour forms a Y), and the striker on
 * Pemain 1's baseline. bodies[0] is always the striker. With `random` (0–1), every piece but the
 * striker is moved by up to RACK_NUDGE in a random direction.
 */
export function rack(random = null) {
  const bodies = [body(STRIKER, 0, BASE_Z), body(QUEEN, 0, 0)];
  const d = PIECE_R * 2 + 0.02;
  const at = (a, dist, kind) => bodies.push(body(kind, Math.cos(a) * dist, Math.sin(a) * dist));
  const tilt = -Math.PI / 2; // a white arm points straight at Pemain 1
  for (let i = 0; i < 6; i++) at(tilt + (i * Math.PI) / 3, d, i % 2 ? BLACK : WHITE);
  for (let i = 0; i < 12; i++) {
    const corner = i % 2 === 0; // the ring's six corners, and the six between them
    const kind = corner ? ((i / 2) % 2 ? BLACK : WHITE) : ((i - 1) / 2) % 2 ? BLACK : WHITE;
    at(tilt + (i * Math.PI) / 6, corner ? 2 * d : d * Math.sqrt(3), kind);
  }
  if (random) {
    for (const b of bodies.slice(1)) {
      const a = random() * 2 * Math.PI, r = Math.sqrt(random()) * RACK_NUDGE;
      b.x += Math.cos(a) * r;
      b.z += Math.sin(a) * r;
    }
  }
  return bodies;
}

export const striker = (bodies) => bodies[0];
export const baseZ = (player) => (player === P1 ? BASE_Z : -BASE_Z);
export const onBoard = (bodies, kind) => bodies.filter((b) => b.kind === kind && !b.in).length;
export const pocketed = (bodies, kind) => bodies.filter((b) => b.kind === kind && b.in).length;
export const moving = (bodies) => bodies.some((b) => !b.in && (b.vx || b.vz));
export const copyBodies = (bodies) => bodies.map((b) => ({ ...b }));

/** Whether the striker can sit at (x, z) without touching a piece. */
export function canPlace(bodies, x, z) {
  return bodies.every((b, i) => i === 0 || b.in || Math.hypot(b.x - x, b.z - z) >= STRIKER_R + b.r + 0.02);
}

/**
 * Puts the striker on `player`'s baseline, as near `x` as it can sit without touching a piece
 * (searching outwards), and still. Returns the x it took.
 */
export function placeStriker(bodies, player, x) {
  const z = baseZ(player);
  const want = Math.max(-BASE_HALF, Math.min(BASE_HALF, x));
  let at = want;
  for (let k = 0; k <= 120; k++) {
    const off = Math.ceil(k / 2) * 0.1 * (k % 2 ? 1 : -1);
    const tryX = want + off;
    if (Math.abs(tryX) > BASE_HALF) continue;
    if (canPlace(bodies, tryX, z)) { at = tryX; break; }
  }
  Object.assign(bodies[0], { x: at, z, vx: 0, vz: 0, in: false });
  return at;
}

/** The nearest free spot to the centre (a piece put back after a foul goes there). */
export function centreSpot(bodies, r = PIECE_R) {
  for (let dist = 0; dist < HALF; dist += 0.3) {
    const n = dist ? Math.ceil((2 * Math.PI * dist) / 0.5) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
      if (bodies.every((b) => b.in || Math.hypot(b.x - x, b.z - z) >= b.r + r + 0.02)) return { x, z };
    }
  }
  return { x: 0, z: 0 };
}

function putBack(bodies, b) {
  const spot = centreSpot(bodies, b.r);
  Object.assign(b, { x: spot.x, z: spot.z, vx: 0, vz: 0, in: false });
}

/** Sends the striker off: `power` 0–1 of MAX_SPEED along (dx, dz). */
export function shoot(bodies, dx, dz, power) {
  const len = Math.hypot(dx, dz) || 1;
  const v = Math.max(0, Math.min(1, power)) * MAX_SPEED;
  bodies[0].vx = (dx / len) * v;
  bodies[0].vz = (dz / len) * v;
}

// ---------- the physics ----------

/**
 * One fixed step: every piece slides, drops into a pocket once it can no longer rest on the rim
 * (dropRadius), bounces off the frame and off the others, and slows. A piece that drops keeps
 * the place and the speed it had as it went over the edge (x, z, vx, vz), so it can be drawn
 * carrying on into the hole. Events are pushed to `events`: { type: 'pocket', i, kind, pocket }
 * · { type: 'hit', n } (two pieces, n their closing speed) · { type: 'wall', n }.
 */
export function step(bodies, events = [], dt = STEP) {
  const n = bodies.length;
  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    if (b.in || (!b.vx && !b.vz)) continue;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    for (let k = 0; k < 4; k++) {
      const p = POCKETS[k];
      if (Math.hypot(b.x - p.x, b.z - p.z) < dropRadius(b.r)) {
        b.in = true;
        events.push({ type: 'pocket', i, kind: b.kind, pocket: k });
        break;
      }
    }
    if (b.in) continue;
    const lim = HALF - b.r;
    if (b.x < -lim || b.x > lim) {
      events.push({ type: 'wall', n: Math.abs(b.vx) });
      b.x = Math.sign(b.x) * lim;
      b.vx = -b.vx * E_WALL;
    }
    if (b.z < -lim || b.z > lim) {
      events.push({ type: 'wall', n: Math.abs(b.vz) });
      b.z = Math.sign(b.z) * lim;
      b.vz = -b.vz * E_WALL;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = bodies[i];
    if (a.in) continue;
    for (let j = i + 1; j < n; j++) {
      const b = bodies[j];
      if (b.in) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const min = a.r + b.r;
      if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue;
      const dist = Math.hypot(dx, dz);
      if (dist >= min || dist < 1e-9) continue;
      const nx = dx / dist, nz = dz / dist;
      const overlap = min - dist, total = a.m + b.m;
      a.x -= nx * overlap * (b.m / total);
      a.z -= nz * overlap * (b.m / total);
      b.x += nx * overlap * (a.m / total);
      b.z += nz * overlap * (a.m / total);
      const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (closing >= 0) continue;
      const j2 = (-(1 + E_PIECE) * closing) / (1 / a.m + 1 / b.m);
      a.vx -= (j2 * nx) / a.m;
      a.vz -= (j2 * nz) / a.m;
      b.vx += (j2 * nx) / b.m;
      b.vz += (j2 * nz) / b.m;
      events.push({ type: 'hit', n: -closing });
    }
  }
  for (const b of bodies) {
    if (b.in || (!b.vx && !b.vz)) continue;
    const speed = Math.hypot(b.vx, b.vz);
    const next = speed - (DECEL + DRAG * speed) * dt;
    if (next < REST) { b.vx = 0; b.vz = 0; continue; }
    b.vx *= next / speed;
    b.vz *= next / speed;
  }
  return events;
}

/** Plays a shot out to the end on these bodies (in place); returns its events. */
export function settle(bodies, maxSeconds = 20) {
  const events = [];
  for (let t = 0; t < maxSeconds && moving(bodies); t += STEP) step(bodies, events);
  for (const b of bodies) { b.vx = 0; b.vz = 0; }
  return events;
}

/** How far a piece let go at speed v0 slides (friction only), and the speed it needs to go `dist`. */
export function slideDistance(v0) {
  return v0 / DRAG - (DECEL / DRAG ** 2) * Math.log(1 + (DRAG * v0) / DECEL);
}
export function speedFor(dist) {
  let lo = 0, hi = 200;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (slideDistance(mid) < dist) lo = mid; else hi = mid;
  }
  return hi;
}
/** The speed a piece let go at v0 still has after sliding `dist` (0 if it stops first). */
export function speedAfter(v0, dist) {
  const left = slideDistance(v0) - dist;
  return left <= 0 ? 0 : speedFor(left);
}

/**
 * Where the striker shot from (sx, sz) along (dx, dz) first touches a piece: { i, x, z } (the
 * striker's centre at the touch, and which piece), or the frame: { i: -1, x, z }. For the guide.
 */
export function castShot(bodies, sx, sz, dx, dz) {
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  let best = Infinity, hit = -1;
  for (let i = 1; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.in) continue;
    const rx = b.x - sx, rz = b.z - sz;
    const along = rx * ux + rz * uz;
    if (along <= 0) continue;
    const side2 = rx * rx + rz * rz - along * along;
    const reach = STRIKER_R + b.r;
    if (side2 >= reach * reach) continue;
    const t = along - Math.sqrt(reach * reach - side2);
    if (t < best) { best = t; hit = i; }
  }
  const lim = HALF - STRIKER_R;
  const wallT = Math.min(
    ux > 0 ? (lim - sx) / ux : ux < 0 ? (-lim - sx) / ux : Infinity,
    uz > 0 ? (lim - sz) / uz : uz < 0 ? (-lim - sz) / uz : Infinity,
  );
  if (wallT < best) return { i: -1, x: sx + ux * wallT, z: sz + uz * wallT };
  return { i: hit, x: sx + ux * best, z: sz + uz * best };
}

/** Where a striker running from (x0, z0) to (x1, z1) first drops into a pocket (its centre within its dropRadius), or null. */
function pocketOnLeg(x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 1e-9) return null;
  const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const R = dropRadius(STRIKER_R);
  let best = null;
  for (const p of POCKETS) {
    const rx = p.x - x0, rz = p.z - z0;
    const along = rx * ux + rz * uz;
    const side2 = rx * rx + rz * rz - along * along;
    if (side2 >= R * R) continue;
    const t = Math.max(0, along - Math.sqrt(R * R - side2));
    if (t <= len && (!best || t < best.t)) best = { t, x: x0 + ux * t, z: z0 + uz * t };
  }
  return best;
}

/**
 * The striker's way from (sx, sz) along (dx, dz), off up to `bounces` cushions: a list of legs
 * { x0, z0, x1, z1, i }, each ending where it touches piece i, the frame (i = -1, and the next leg
 * goes on from there) or drops into a pocket (i = -2). For the guide and the AI. Off a cushion it
 * goes as the physics sends it: the speed across the cushion drops to E_WALL of itself, the speed
 * along it stays, so it comes off at a flatter angle than it went in.
 */
export function castPath(bodies, sx, sz, dx, dz, bounces = 0) {
  const lim = HALF - STRIKER_R;
  const len = Math.hypot(dx, dz) || 1;
  let ux = dx / len, uz = dz / len, x = sx, z = sz;
  const legs = [];
  for (let k = 0; k <= bounces; k++) {
    const hit = castShot(bodies, x, z, ux, uz);
    const pocket = pocketOnLeg(x, z, hit.x, hit.z);
    if (pocket) { legs.push({ x0: x, z0: z, x1: pocket.x, z1: pocket.z, i: -2 }); break; }
    legs.push({ x0: x, z0: z, x1: hit.x, z1: hit.z, i: hit.i });
    if (hit.i !== -1) break;
    if (Math.abs(Math.abs(hit.x) - lim) < 1e-4) ux = -ux * E_WALL;
    if (Math.abs(Math.abs(hit.z) - lim) < 1e-4) uz = -uz * E_WALL;
    const n = Math.hypot(ux, uz);
    ux /= n;
    uz /= n;
    x = hit.x;
    z = hit.z;
  }
  return legs;
}

// ---------- the rules ----------

/**
 * A new match. mode: 'ai' (you are Pemain 1, the AI Pemain 2) or 'duo' (two players on one
 * phone). Pemain 1 (White) breaks. `random`: nudges the rack (see RACK_NUDGE); the game passes
 * one, and the bodies are saved with the match, so a reload plays the same board.
 * queen: { state: 'board' | 'pending' | 'covered', by } — 'pending' while its pocketer still has
 * to cover it with one of their own men.
 */
export function newMatch(mode = 'ai', breaker = P1, random = null) {
  const bodies = rack(random);
  if (breaker !== P1) placeStriker(bodies, breaker, 0);
  return { mode, bodies, turn: breaker, queen: { state: 'board', by: null }, over: false, winner: null, shots: 0 };
}

// ---------- a match to 25 points ----------

/**
 * A match of several boards, as in real carrom: the winner of a board scores 1 point for each of
 * the other side's men still on it, and 3 more for the Queen if they covered her (only while
 * they have fewer than 22). First to 25 wins; after 8 boards, the one ahead (or the next board
 * that puts someone ahead). The breaks take turns.
 */
export const SERIES = { target: 25, boards: 8, queen: 3, queenUntil: 22 };
export function newSeries() {
  return { scores: [0, 0], boards: [], over: false, winner: null };
}
/** The break for the next board: Pemain 1 on the odd boards, Pemain 2 on the even ones. */
export const nextBreaker = (series) => (series.boards.length % 2 ? P2 : P1);
/** Adds a finished board (match.over) to the series; returns { winner, points, queen }. */
export function scoreBoard(series, match) {
  const w = match.winner;
  const left = PIECES_EACH - pocketed(match.bodies, COLOUR[1 - w]);
  const queen = match.queen.state === 'covered' && match.queen.by === w && series.scores[w] < SERIES.queenUntil;
  const points = left + (queen ? SERIES.queen : 0);
  series.scores[w] += points;
  series.boards.push({ winner: w, points, queen });
  const [a, b] = series.scores;
  if (Math.max(a, b) >= SERIES.target || (series.boards.length >= SERIES.boards && a !== b)) {
    series.over = true;
    series.winner = a > b ? P1 : P2;
  }
  return { winner: w, points, queen };
}

/**
 * Judges a shot once everything has stopped, from its events (step's): who scored, fouls, the
 * Queen, and whose turn is next. Changes the match (pieces put back on the board, the turn, the
 * winner) and returns what happened, for the status line:
 * { keep, foul, mine, theirs, queen: null | 'returned' | 'pending' | 'covered', lastBack, returned }
 *
 * - A man of your own colour pocketed: you shoot again.
 * - The striker pocketed (a foul): your turn ends; your men pocketed on that shot go back to the
 *   centre, and one more you had pocketed as a penalty; a Queen pocketed on it, or waiting for
 *   your cover, goes back too.
 * - The Queen: pocket it only once you have pocketed a man of your own (else it goes back). Then
 *   cover it: pocket one of your own on that shot or the next, or it goes back to the centre.
 * - A colour's last man may only go in once the Queen is covered; before that it goes back.
 * - The board ends when a colour's last man is in (the Queen covered): its player wins.
 */
export function judge(match, events) {
  const { bodies } = match;
  const me = match.turn, mine = COLOUR[me], theirs = COLOUR[1 - me];
  const inNow = events.filter((e) => e.type === 'pocket').map((e) => bodies[e.i]);
  const strikerIn = inNow.some((b) => b.kind === STRIKER);
  const myIn = inNow.filter((b) => b.kind === mine);
  const theirIn = inNow.filter((b) => b.kind === theirs);
  const queenIn = inNow.some((b) => b.kind === QUEEN);
  const queenBody = bodies.find((b) => b.kind === QUEEN);
  const out = { keep: false, foul: strikerIn, mine: myIn.length, theirs: theirIn.length, queen: null, lastBack: false, returned: 0 };
  const waiting = match.queen.state === 'pending' && match.queen.by === me;
  const backQueen = () => {
    putBack(bodies, queenBody);
    match.queen = { state: 'board', by: null };
    out.queen = 'returned';
  };

  if (strikerIn) {
    if (queenIn || waiting) backQueen();
    for (const b of myIn) putBack(bodies, b);
    out.returned = myIn.length;
    const penalty = bodies.find((b) => b.kind === mine && b.in);
    if (penalty) { putBack(bodies, penalty); out.returned++; }
  } else if (queenIn) {
    const before = pocketed(bodies, mine) - myIn.length;
    if (before === 0 && myIn.length === 0) backQueen(); // too early: no man of your own in yet
    else if (myIn.length) { match.queen = { state: 'covered', by: me }; out.queen = 'covered'; out.keep = true; }
    else { match.queen = { state: 'pending', by: me }; out.queen = 'pending'; out.keep = true; }
  } else if (waiting) {
    if (myIn.length) { match.queen = { state: 'covered', by: me }; out.queen = 'covered'; out.keep = true; } else backQueen();
  } else {
    out.keep = myIn.length > 0;
  }

  // A colour's last man can't go in before the Queen is covered: it comes back.
  if (match.queen.state !== 'covered') {
    for (const colour of [mine, theirs]) {
      if (pocketed(bodies, colour) < PIECES_EACH) continue;
      const last = inNow.find((b) => b.kind === colour) ?? bodies.find((b) => b.kind === colour && b.in);
      putBack(bodies, last);
      out.lastBack = true;
      if (colour === mine) out.keep = false;
    }
  }

  match.shots++;
  const done = [mine, theirs].filter((c) => pocketed(bodies, c) === PIECES_EACH);
  if (done.length) {
    match.over = true;
    match.winner = done.includes(mine) ? me : 1 - me;
    return out;
  }
  if (!out.keep) match.turn = 1 - me;
  return out;
}

/**
 * The points a round against the AI earns Pemain 1: 100 for each White man in at the end, 150 if
 * you covered the Queen, and the level's bonus for a win (Susah: 900). At most 1,950.
 */
export function roundPoints(match, level) {
  if (match.mode !== 'ai') return 0;
  const { bodies } = match;
  return pocketed(bodies, WHITE) * POINTS.piece
    + (match.queen.state === 'covered' && match.queen.by === P1 ? POINTS.queen : 0)
    + (match.over && match.winner === P1 ? LEVELS[level]?.bonus ?? 0 : 0);
}

// ---------- the AI ----------

/** May `player` go for the Queen now: still on the board, and a man of their own already in. */
const queenOpen = (match, player) => match.queen.state === 'board' && pocketed(match.bodies, COLOUR[player]) > 0;

/** How many men lie across the way from `t` to the pocket along (ux, uz), `tp` long. */
function blockers(bodies, t, ux, uz, tp) {
  let n = 0;
  for (const o of bodies) {
    if (o === t || o.in || o === bodies[0]) continue;
    const along = (o.x - t.x) * ux + (o.z - t.z) * uz;
    if (along <= 0 || along >= tp) continue;
    const side = Math.abs((o.x - t.x) * -uz + (o.z - t.z) * ux);
    if (side < t.r + o.r) n++;
  }
  return n;
}

/** The striker speed at the touch that sends `t` the `tp` to the pocket's centre and a little past, at this cut. */
function speedAtHit(t, tp, cut) {
  const manSpeed = speedFor(tp + 0.4) * 1.1;
  return manSpeed / (((1 + E_PIECE) * MASS.striker) / (MASS.striker + t.m) * cut);
}

/**
 * Every pot it can see: from 25 spots along its baseline, each of its men (and the Queen, when
 * open) into each pocket, by the ghost-ball rule: strike the man on the far side from the pocket.
 * Each gets a score (a straighter, shorter, unblocked shot is better) and the power to drop it.
 * With `bank`, also the same pots played off one cushion: aim at the ghost's mirror image in it.
 */
export function candidates(match, player, { bank = false } = {}) {
  const { bodies } = match;
  const z = baseZ(player);
  const targets = bodies.filter((b) => !b.in && (b.kind === COLOUR[player] || (b.kind === QUEEN && queenOpen(match, player))));
  const out = [];
  for (let k = 0; k <= 24; k++) {
    const sx = -BASE_HALF + (k / 24) * BASE_HALF * 2;
    if (!canPlace(bodies, sx, z)) continue;
    for (const t of targets) {
      for (const p of POCKETS) {
        const tpx = p.x - t.x, tpz = p.z - t.z, tp = Math.hypot(tpx, tpz);
        const ux = tpx / tp, uz = tpz / tp;
        const gx = t.x - ux * (STRIKER_R + t.r), gz = t.z - uz * (STRIKER_R + t.r);
        const sgx = gx - sx, sgz = gz - z, sg = Math.hypot(sgx, sgz);
        if (sg < 0.05) continue;
        const dx = sgx / sg, dz = sgz / sg;
        const cut = dx * ux + dz * uz; // 1 for a straight shot
        if (cut < 0.3) continue;
        const blocked = blockers(bodies, t, ux, uz, tp);
        const first = castShot(bodies, sx, z, dx, dz);
        if (first.i >= 0 && bodies[first.i] === t) {
          // The power: the man needs to slide past the pocket's centre; the striker gives it a
          // share of its speed by the cut; and the striker slows on its way there.
          const launch = speedFor(slideDistance(speedAtHit(t, tp, cut)) + sg);
          const power = launch / MAX_SPEED;
          if (power <= 1) {
            const score = cut * 100 - tp * 3 - sg - blocked * 60 + (t.kind === QUEEN ? 30 : 0);
            out.push({ x: sx, dx, dz, power: Math.max(0.12, power), score, target: t.kind });
          }
        }
        if (bank) out.push(...bankShots(bodies, t, sx, z, gx, gz, ux, uz, tp, blocked));
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * The pot of `t` (its ghost at gx, gz) from the striker at (sx, sz), off each of the four cushions:
 * aim at the ghost's image behind the cushion. A cushion that kept all the speed across it would
 * put the image as far behind it as the ghost is in front; this one keeps E_WALL of it, so the
 * striker comes off flatter, and the image is 1 / E_WALL as far behind.
 */
function bankShots(bodies, t, sx, sz, gx, gz, ux, uz, tp, blocked) {
  const lim = HALF - STRIKER_R;
  const out = [];
  const behind = (wall, g) => wall + (wall - g) / E_WALL;
  for (const [mx, mz] of [[behind(lim, gx), gz], [behind(-lim, gx), gz], [gx, behind(lim, gz)], [gx, behind(-lim, gz)]]) {
    const ax = mx - sx, az = mz - sz, a = Math.hypot(ax, az);
    if (a < 0.05) continue;
    const dx = ax / a, dz = az / a;
    const legs = castPath(bodies, sx, sz, dx, dz, 1);
    if (legs.length !== 2 || legs[0].i !== -1 || legs[1].i < 0 || bodies[legs[1].i] !== t) continue;
    const l1 = Math.hypot(legs[0].x1 - legs[0].x0, legs[0].z1 - legs[0].z0);
    const l2x = legs[1].x1 - legs[1].x0, l2z = legs[1].z1 - legs[1].z0, l2 = Math.hypot(l2x, l2z);
    if (l2 < 0.05 || Math.hypot(legs[1].x1 - gx, legs[1].z1 - gz) > 0.05) continue; // it must touch at the ghost
    const cut = (l2x / l2) * ux + (l2z / l2) * uz;
    if (cut < 0.3) continue;
    // The cushion takes E_WALL of the speed across it, and leaves the speed along it.
    const n = Math.abs(Math.abs(legs[0].x1) - lim) < 1e-4 ? Math.abs(dx) : Math.abs(dz);
    const keep = Math.sqrt(1 - n * n + (E_WALL * n) ** 2);
    const afterWall = speedFor(slideDistance(speedAtHit(t, tp, cut)) + l2);
    const launch = speedFor(slideDistance(afterWall / keep) + l1);
    const power = launch / MAX_SPEED;
    if (power > 1) continue;
    const score = cut * 100 - tp * 3 - (l1 + l2) - blocked * 60 - 35 + (t.kind === QUEEN ? 30 : 0);
    out.push({ x: sx, dx, dz, power: Math.max(0.12, power), score, target: t.kind, bank: true });
  }
  return out;
}

/** The best pot `player` would have on these bodies (0 if none): what a shot leaves the other side. */
function bestChance(match, player, bodies) {
  const list = candidates({ ...match, bodies }, player);
  return list.length ? Math.max(0, list[0].score) : 0;
}

/** How good a shot's end is for `player` (the AI plays its tries out and keeps the best). */
function outcomeScore(match, player, events, bodies) {
  const mine = COLOUR[player], theirs = COLOUR[1 - player];
  let s = 0;
  for (const e of events) {
    if (e.type !== 'pocket') continue;
    if (e.kind === STRIKER) s -= 150;
    else if (e.kind === mine) s += 100;
    else if (e.kind === theirs) s -= 60;
    else if (e.kind === QUEEN) s += queenOpen(match, player) ? 70 : -20;
  }
  // Men of its own near pockets afterwards are chances for its next shot.
  for (const b of bodies) {
    if (b.in || b.kind !== mine) continue;
    const near = Math.min(...POCKETS.map((p) => Math.hypot(b.x - p.x, b.z - p.z)));
    s += Math.max(0, 6 - near) * 1.5;
  }
  return s;
}

/**
 * The AI's shot: { x (its striker's place on the baseline), dx, dz, power }. Mudah takes one of
 * its few best-looking pots; Sederhana and Susah play their best 6 or 18 out in the physics (at
 * two powers) and keep the one that ends best. Then it misses by a little, less at each level.
 * `random` is a function giving 0–1 (Math.random, or a seeded one in tests).
 */
export function planShot(match, level = 'sederhana', random = Math.random) {
  const lv = LEVELS[level] ?? LEVELS.sederhana;
  const player = match.turn;
  const list = candidates(match, player, { bank: lv.bank });
  let shot = null;
  /** Plays a shot out on a copy of the board and scores where it ends. */
  const tryShot = (c, power) => {
    const bodies = copyBodies(match.bodies);
    placeStriker(bodies, player, c.x);
    shoot(bodies, c.dx, c.dz, power);
    const events = settle(bodies);
    let s = outcomeScore(match, player, events, bodies);
    // Susah: a shot that ends its turn is worse the easier a pot it leaves the other side.
    const keeps = events.some((e) => e.type === 'pocket' && e.kind === COLOUR[player]) && !events.some((e) => e.type === 'pocket' && e.kind === STRIKER);
    if (lv.safe && !keeps) s -= bestChance(match, 1 - player, bodies) * 0.5;
    return s;
  };
  if (lv.tries && list.length) {
    let best = -Infinity;
    for (const c of list.slice(0, lv.tries)) {
      for (const k of [1, 1.25]) {
        const power = Math.min(1, c.power * k);
        const s = tryShot(c, power);
        if (s > best) { best = s; shot = { ...c, power }; }
      }
    }
  } else if (list.length) {
    shot = list[Math.floor(random() * Math.min(lv.pick, list.length))];
  }
  if (!shot && lv.safe) {
    // Nothing to pot: from a few places on its line, drive at its nearer men, softly or firmly,
    // and keep the one that leaves the board best for it (and worst for the other side).
    const { bodies } = match;
    const z = baseZ(player);
    let best = -Infinity;
    for (const x of [-4, -1.5, 0, 1.5, 4]) {
      const at = placeStriker(copyBodies(bodies), player, x);
      const own = bodies.filter((b) => !b.in && b.kind === COLOUR[player])
        .sort((a, b) => Math.hypot(a.x - at, a.z - z) - Math.hypot(b.x - at, b.z - z)).slice(0, 2);
      for (const t of own) {
        for (const power of [0.45, 0.75]) {
          const c = { x: at, dx: t.x - at, dz: t.z - z };
          const s = tryShot(c, power);
          if (s > best) { best = s; shot = { ...c, power }; }
        }
      }
    }
  }
  if (!shot) {
    // Nothing to pot: drive at the nearest man of its own from the middle of the line.
    const { bodies } = match;
    const z = baseZ(player);
    const x = placeStriker(copyBodies(bodies), player, 0);
    const own = bodies.filter((b) => !b.in && b.kind === COLOUR[player]);
    const t = own.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? { x: 0, z: 0 };
    shot = { x, dx: t.x - x, dz: t.z - z, power: 0.7 };
  }
  const turn = (random() * 2 - 1) * lv.jitter;
  const c = Math.cos(turn), s = Math.sin(turn);
  return {
    x: shot.x,
    dx: shot.dx * c - shot.dz * s,
    dz: shot.dx * s + shot.dz * c,
    power: Math.max(0.1, Math.min(1, shot.power * (1 + (random() * 2 - 1) * lv.power))),
  };
}
