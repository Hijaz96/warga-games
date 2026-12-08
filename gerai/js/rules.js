// Gerai Siswa: the rules. Pure, no DOM. A nasi lemak stall at waktu rehat, played in ten levels.
// Customers come to the counter (four places, the rest queue behind), each with an order: a plate
// of nasi lemak with lauk, a drink, or both. The player builds the order on the dulang (tray) from
// the stations and hands it to the customer.
//
// Every level lasts LEVEL_TIME seconds and brings a set number of customers; serve as many as you
// can. Serve at least the level's target to go on to the next. Levels add to the
// menu and ask for bigger orders, and some bring trouble:
//  * orang baran can't wait: a few seconds, then they storm off, which costs one of five lives;
//  * scammers (in dark glasses, from level 4) take whatever tray they're handed and run without
//    paying; left alone, they soon wander off, at no cost.
// Anyone else waits a while, then just walks off, at no cost. Handing over the wrong order costs
// a life. Every level starts with all five lives again.
//
// Ayam goreng and teh tarik run out: when a station is empty, tapping it makes a fresh batch,
// which takes a few seconds. The rest are always there.
//
// The customers and their orders come from their own seeded generator for each level, never from
// what the player does, so a Cabaran Harian brings the same people with the same orders for
// everyone that day.
//
// Cabaran Harian is one of the middle levels (DAILY_LEVELS), picked from the day's seed, with
// DAILY_LIVES lives: customers keep coming for the whole LEVEL_TIME (one every DAILY_GAP seconds
// or so), and there's no target: the more served, the higher the score. It ends when the time
// is up ('done') or the lives are lost ('lives').
import { mulberry32, hashString } from '../../shared/rng.js';

export const DT = 1 / 60;

/** Places at the counter; anyone else waits in the queue behind. */
export const SLOTS = 4;
export const LIVES = 5;
/** Cabaran Harian's lives: a slip is forgiven, a careless run is not. */
export const DAILY_LIVES = 3;
/**
 * The levels (0-based) Cabaran Harian picks from: past the first two-item menu, short of the
 * five-item orders, so every day asks for some skill and none is out of reach.
 */
export const DAILY_LEVELS = [3, 4, 5, 6, 7];
/** In Cabaran Harian, a customer comes about this many seconds after the last, all level long. */
export const DAILY_GAP = 1;

/** What the stall sells. Every item served is worth ITEM_POINTS (doubled when served at once). */
export const ITEMS = {
  nasi: { name: 'Nasi lemak' },
  telur: { name: 'Telur' },
  rendang: { name: 'Rendang' },
  ayam: { name: 'Ayam goreng' },
  teh: { name: 'Teh tarik' },
  sirap: { name: 'Sirap ais' },
};
export const ITEM_POINTS = 10;
/** The lauk that go on the plate (each once), in the order they are shown. */
export const LAUK = ['telur', 'rendang', 'ayam'];
export const MAX_LAUK = LAUK.length;
export const AIR = ['teh', 'sirap'];
export const STATIONS = ['nasi', ...LAUK, ...AIR];

/** Every level lasts this many seconds. */
export const LEVEL_TIME = 30;

/**
 * The ten levels: customers who come, how many must be served to pass, what the level adds to the
 * menu, how many items its orders have, and how many of the customers are scammers and orang
 * baran. Nobody can serve them all in 30 seconds: the targets fall as the orders grow, so the
 * last levels take real speed.
 */
export const LEVELS = [
  // Trouble comes in one kind at a time (orang baran at 3, scammers at 4), then grows by one
  // every level or two, never both at once.
  { count: 20, target: 15, adds: ['nasi', 'sirap'], sizes: [1] },
  { count: 22, target: 14, adds: ['telur'], sizes: [1, 2] },
  { count: 24, target: 13, adds: [], sizes: [1, 2], baran: 1 },
  { count: 26, target: 12, adds: ['teh'], sizes: [1, 2], baran: 1, scam: 1 },
  { count: 28, target: 11, adds: [], sizes: [2, 3], baran: 2, scam: 1 },
  { count: 30, target: 10, adds: ['rendang'], sizes: [2, 3], baran: 2, scam: 1 },
  { count: 32, target: 9, adds: [], sizes: [2, 3, 4], baran: 2, scam: 2 },
  { count: 34, target: 8, adds: ['ayam'], sizes: [2, 3, 4], baran: 3, scam: 2 },
  { count: 35, target: 7, adds: [], sizes: [3, 4, 5], baran: 3, scam: 2 },
  { count: 35, target: 7, adds: [], sizes: [3, 4, 5], baran: 3, scam: 3 },
].map((l) => ({ scam: 0, baran: 0, ...l }));

/** Customers arrive over the first ARRIVE_SPAN seconds of a level, so the last can still be served. */
export const ARRIVE_SPAN = 11;
/** Each whole second left when every customer of a level is done early is worth this much. */
export const TIME_BONUS = 5;

/** The menu at a level (0-based): everything added up to and including it. */
export const menuAt = (level) => LEVELS.slice(0, level + 1).flatMap((l) => l.adds);

/** The stations that run out: a batch takes `seconds` and makes `makes`. They start with `start`. */
export const BATCH = {
  ayam: { verb: 'Goreng', seconds: 4, makes: 4, start: 4 },
  teh: { verb: 'Tarik', seconds: 2.5, makes: 2, start: 2 },
};

/**
 * Seconds a customer waits at the counter (the countdown over their head): a while for most,
 * a few for orang baran; a scammer wanders off after a while.
 */
export const PATIENCE = { normal: 15, baran: 6, scam: 8 };
/** Who comes (only their look differs), and how often. */
export const KINDS = {
  pelajar: { name: 'Pelajar', chance: 0.6 },
  pensyarah: { name: 'Pensyarah', chance: 0.22 },
  pakguard: { name: 'Pak Guard', chance: 0.18 },
};
/** How many looks each kind has (art.js draws them). */
export const LOOKS = 4;

/** In the queue, patience runs at half speed: they can see they're being served in turn. */
export const QUEUE_PACE = 0.5;
/** Handing over the wrong order: the customer loses this many seconds of patience, and the player a life. */
export const WRONG_PENALTY = 2;

// ---------- orders ----------

export const emptyTray = () => ({ nasi: false, lauk: [], air: null });
export const trayEmpty = (tray) => !tray.nasi && !tray.air;
/** How many items an order (or a tray) has. */
export const orderSize = (o) => (o.nasi ? 1 : 0) + o.lauk.length + (o.air ? 1 : 0);

/** Whether the tray holds exactly this order. */
export function matches(order, tray) {
  return order.nasi === tray.nasi && order.air === tray.air
    && order.lauk.length === tray.lauk.length && order.lauk.every((k) => tray.lauk.includes(k));
}

/** Every order that can be made from a menu: lauk only on a plate, and something in each. */
export function ordersFrom(menu) {
  const lauk = LAUK.filter((k) => menu.includes(k));
  const airs = [null, ...AIR.filter((k) => menu.includes(k))];
  const out = [];
  for (const nasi of menu.includes('nasi') ? [false, true] : [false]) {
    for (let mask = 0; mask < 1 << lauk.length; mask++) {
      const l = lauk.filter((_, i) => mask & (1 << i));
      if (l.length && !nasi) continue;
      for (const air of airs) if (nasi || air) out.push({ nasi, lauk: l, air });
    }
  }
  return out;
}

/** The orders a level can ask for, by size. */
function orderPool(level) {
  const all = ordersFrom(menuAt(level));
  return LEVELS[level].sizes.map((n) => all.filter((o) => orderSize(o) === n)).filter((list) => list.length);
}

/** The most an order can be worth at a level: its biggest size, served at once. */
export const maxOrderPoints = (level) => Math.max(...LEVELS[level].sizes) * ITEM_POINTS * 2;

/**
 * The most a whole game can score: every paying customer served at once with the biggest order,
 * and every level done with all its time left. The server's limit (hub supabase/arked.sql) follows.
 */
export const MAX_POINTS = LEVELS.reduce((n, l, i) => n + (l.count - l.scam) * maxOrderPoints(i) + LEVEL_TIME * TIME_BONUS, 0);
/** Checked by the tests against a bot that serves everyone the moment they arrive. */
export const MAX_POINTS_PER_SECOND = 200;

/** Cabaran Harian's level (0-based) for the day's seed: the same for everyone that day. */
export const dailyLevel = (seed) => DAILY_LEVELS[Math.floor(mulberry32(hashString(`${seed}:daily`))() * DAILY_LEVELS.length)];

/**
 * The customers of one level for one seed: call next() for each in turn, until peek() is
 * Infinity. They arrive spread over ARRIVE_SPAN seconds; the scammers and orang baran are
 * among them at random, never the first two.
 *
 * Endless (Cabaran Harian): they keep coming, one every DAILY_GAP seconds or so, until the
 * level's time is up; each one from the third on is trouble at the level's own rate.
 */
export function createSpawner(seed, level, { endless = false } = {}) {
  const rng = mulberry32(hashString(`${seed}:${level}${endless ? ':daily' : ''}`));
  const kinds = Object.keys(KINDS);
  const pool = orderPool(level);
  const { scam, baran } = LEVELS[level];
  const count = endless ? Infinity : LEVELS[level].count;
  const gap = endless ? DAILY_GAP : ARRIVE_SPAN / count;
  // Who is trouble: pick their places in the line (from the third on).
  const traits = [];
  if (endless) {
    const rate = { scam: scam / LEVELS[level].count, baran: baran / LEVELS[level].count };
    traits.pick = (i) => {
      if (i < 2) return null;
      const u = rng();
      return u < rate.scam ? 'scam' : u < rate.scam + rate.baran ? 'baran' : null;
    };
  } else {
    traits.push(...Array(count).fill(null));
    const free = Array.from({ length: count - 2 }, (_, i) => i + 2);
    for (const [trait, n] of [['scam', scam], ['baran', baran]]) {
      for (let i = 0; i < n; i++) traits[free.splice(Math.floor(rng() * free.length), 1)[0]] = trait;
    }
  }
  let t = 0.3;
  let id = 0;
  const pickKind = () => {
    let u = rng();
    for (const k of kinds) {
      u -= KINDS[k].chance;
      if (u < 0) return k;
    }
    return kinds[0];
  };
  return {
    peek: () => (id < count && t < LEVEL_TIME ? t : Infinity),
    left: () => (endless ? Infinity : count - id),
    next() {
      const trait = endless ? traits.pick(id) : traits[id];
      id += 1;
      const kind = pickKind();
      const sizes = pool[Math.floor(rng() * pool.length)];
      const o = sizes[Math.floor(rng() * sizes.length)];
      const order = { nasi: o.nasi, lauk: [...o.lauk], air: o.air };
      const look = Math.floor(rng() * LOOKS);
      const customer = { id: level * 1000 + id, kind, trait, order, look, at: t };
      t += gap * (0.6 + 0.8 * rng());
      return customer;
    },
  };
}

// ---------- the game ----------

function startLevel(g, level) {
  g.level = level;
  g.levelT = 0;
  g.levelServed = 0;
  g.lives = maxLives(g); // every level starts with a full set
  g.stage = 'play';
  g.counter = Array(SLOTS).fill(null);
  g.queue = [];
  g.tray = emptyTray();
  g.stock = Object.fromEntries(Object.entries(BATCH).map(([k, b]) => [k, b.start]));
  g.batch = Object.fromEntries(Object.keys(BATCH).map((k) => [k, 0])); // seconds left on a batch, 0 for none
  g.spawner = createSpawner(g.seed, level, { endless: g.daily });
}

/** Lives at the start of each level: five, or DAILY_LIVES in Cabaran Harian. */
export const maxLives = (g) => (g.daily ? DAILY_LIVES : LIVES);

export function createGame({ seed, daily = false }) {
  const g = {
    seed,
    t: 0, // seconds played, over all levels
    daily,
    over: false,
    reason: null, // 'win' | 'time' (target missed) | 'done' (Cabaran Harian's time up) | 'lives' | 'quit'
    lives: LIVES,
    score: 0,
    served: 0,
    angry: 0,
    scammed: 0, // trays taken by scammers
    wrong: 0,
    cleared: 0, // levels cleared
    bonus: 0, // the time bonus of the last level cleared
  };
  startLevel(g, daily ? dailyLevel(seed) : 0);
  return g;
}

/** The level's details now: { count, target, adds, sizes, scam, baran }. */
export const levelOf = (g) => LEVELS[g.level];
/** Seconds left on the level's countdown. */
export const timeLeft = (g) => Math.max(0, LEVEL_TIME - g.levelT);
/** The countdown as M:SS, rounded up (it shows 0:01 until the very end). */
export function countdownText(seconds) {
  const s = Math.ceil(seconds - 1e-9);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Seconds this customer waits at most. */
export const patienceOf = (c) => PATIENCE[c.trait ?? 'normal'];
/** Patience left, from 1 (just came) to 0 (walking off). */
export const patienceLeft = (c) => Math.max(0, 1 - c.wait / patienceOf(c));
/** Whole seconds left before the customer walks off, for the number over their head. */
export const secondsLeft = (c) => Math.max(0, Math.ceil(patienceOf(c) - c.wait - 1e-9));

/** Points for serving this customer now: 10 an item, up to double for no waiting. */
export const pointsFor = (c) => Math.round(orderSize(c.order) * ITEM_POINTS * (1 + patienceLeft(c)));

/** Puts back a glass or a piece taken from a station that runs out. */
function giveBack(g, item) {
  if (item in BATCH) g.stock[item] += 1;
}

/** Takes one from a station that runs out, or starts a batch when it's empty. */
function take(g, item) {
  if (!(item in BATCH) || g.stock[item] > 0) {
    if (item in BATCH) g.stock[item] -= 1;
    return 'add';
  }
  if (g.batch[item] > 0) return 'busy';
  g.batch[item] = BATCH[item].seconds;
  return 'batch';
}

const playing = (g) => !g.over && g.stage === 'play';

/**
 * The player taps a station. A plate, lauk or drink already on the tray comes off (taking the
 * plate off clears its lauk); otherwise it goes on. A lauk puts a plate down first if there's
 * none. Returns what happened: 'add' | 'remove' | 'locked' (not on this level's menu yet) |
 * 'batch' (the station was empty and starts making more) | 'busy' (still making) | 'none'.
 */
export function add(g, item) {
  if (!playing(g) || !(item in ITEMS)) return 'none';
  if (!menuAt(g.level).includes(item)) return 'locked';
  const { tray } = g;
  if (item === 'nasi') {
    if (tray.nasi) {
      for (const k of tray.lauk) giveBack(g, k);
      tray.nasi = false;
      tray.lauk = [];
      return 'remove';
    }
    tray.nasi = true;
    return 'add';
  }
  if (LAUK.includes(item)) {
    if (tray.lauk.includes(item)) {
      tray.lauk = tray.lauk.filter((k) => k !== item);
      giveBack(g, item);
      return 'remove';
    }
    const got = take(g, item);
    if (got !== 'add') return got;
    tray.nasi = true;
    tray.lauk = LAUK.filter((k) => k === item || tray.lauk.includes(k));
    return 'add';
  }
  // A drink: the same one comes off; another one replaces it.
  if (tray.air === item) {
    tray.air = null;
    giveBack(g, item);
    return 'remove';
  }
  const got = take(g, item);
  if (got !== 'add') return got;
  if (tray.air) giveBack(g, tray.air);
  tray.air = item;
  return 'add';
}

/** Empties the tray. What came from ayam and teh is wasted. Returns 'bin' or 'none'. */
export function bin(g) {
  if (!playing(g) || trayEmpty(g.tray)) return 'none';
  g.tray = emptyTray();
  return 'bin';
}

/**
 * Hands the tray to the customer at a place at the counter:
 *  * the right order: they pay and go ({ result: 'serve', points, customer, slot });
 *  * a scammer: grabs whatever tray it is and runs without paying ({ result: 'scam', … });
 *  * the wrong order: they wait on, a little less patient, the tray stays and a life is lost
 *    ({ result: 'wrong', … }; with the last life, the game is over);
 *  * nobody there, or an empty tray: { result: 'none' }.
 */
export function serve(g, slot) {
  const c = g.counter[slot];
  if (!playing(g) || !c || trayEmpty(g.tray)) return { result: 'none' };
  if (c.trait === 'scam') {
    g.counter[slot] = null;
    g.tray = emptyTray();
    g.scammed += 1;
    return { result: 'scam', customer: c, slot };
  }
  if (!matches(c.order, g.tray)) {
    c.wait = Math.min(patienceOf(c) - DT, c.wait + WRONG_PENALTY);
    g.wrong += 1;
    g.lives -= 1;
    if (g.lives <= 0) end(g, 'lives');
    return { result: 'wrong', customer: c, slot };
  }
  const points = pointsFor(c);
  g.score += points;
  g.served += 1;
  g.levelServed += 1;
  g.counter[slot] = null;
  g.tray = emptyTray();
  return { result: 'serve', points, customer: c, slot };
}

/**
 * The level is over: through to the next with the target met (the last level wins), else out.
 * Cabaran Harian has no target: its one level just ends.
 */
function finishLevel(g, events) {
  if (g.daily) {
    end(g, 'done');
    return;
  }
  if (g.levelServed < levelOf(g).target) {
    end(g, 'time');
    return;
  }
  g.bonus = Math.floor(timeLeft(g) + 1e-9) * TIME_BONUS;
  g.score += g.bonus;
  g.cleared += 1;
  g.stage = 'clear';
  events.push({ type: 'clear', level: g.level, bonus: g.bonus });
  if (g.level === LEVELS.length - 1) end(g, 'win');
}

/** After a cleared level: the next one, with its fresh customers. Returns whether there was one. */
export function nextLevel(g) {
  if (g.over || g.stage !== 'clear' || g.level >= LEVELS.length - 1) return false;
  startLevel(g, g.level + 1);
  return true;
}

/** Moves the head of the queue to free places at the counter, leftmost first. */
function seat(g, events) {
  for (let i = 0; i < SLOTS && g.queue.length; i++) {
    if (g.counter[i]) continue;
    const c = g.queue.shift();
    g.counter[i] = c;
    events.push({ type: 'seat', customer: c, slot: i });
  }
}

/** Patience gone: an orang baran storms off, costing a life; anyone else just walks off. */
function walkOff(g, c, slot, events) {
  if (slot >= 0) g.counter[slot] = null;
  else g.queue = g.queue.filter((q) => q !== c);
  if (c.trait !== 'baran') {
    events.push({ type: 'wander', customer: c, slot });
    return;
  }
  g.lives -= 1;
  g.angry += 1;
  events.push({ type: 'angry', customer: c, slot });
  if (g.lives <= 0) end(g, 'lives');
}

/** Advances the game by DT. Returns what happened, for sounds and effects. */
export function step(g) {
  const events = [];
  if (!playing(g)) return events;
  g.t += DT;
  g.levelT += DT;
  while (g.spawner.peek() <= g.levelT) {
    g.queue.push({ ...g.spawner.next(), wait: 0 });
    events.push({ type: 'arrive', customer: g.queue.at(-1) });
  }
  seat(g, events);
  for (const k of Object.keys(BATCH)) {
    if (g.batch[k] <= 0) continue;
    g.batch[k] -= DT;
    if (g.batch[k] <= 1e-9) {
      g.batch[k] = 0;
      g.stock[k] += BATCH[k].makes;
      events.push({ type: 'ready', item: k });
    }
  }
  for (let i = 0; i < SLOTS && !g.over; i++) {
    const c = g.counter[i];
    if (!c) continue;
    c.wait += DT;
    if (c.wait >= patienceOf(c)) walkOff(g, c, i, events);
  }
  for (const c of [...g.queue]) {
    if (g.over) break;
    c.wait += DT * QUEUE_PACE;
    if (c.wait >= patienceOf(c)) walkOff(g, c, -1, events);
  }
  if (!g.over) seat(g, events);
  // The level ends when its time is up, or sooner once every customer has come and gone.
  const everyoneDone = g.spawner.peek() === Infinity && !g.queue.length && g.counter.every((c) => !c);
  if (!g.over && (g.levelT >= LEVEL_TIME - 1e-9 || everyoneDone)) finishLevel(g, events);
  if (g.over) events.push({ type: 'over', reason: g.reason });
  return events;
}

export function end(g, reason) {
  if (g.over) return;
  g.over = true;
  g.reason = reason;
}
