// Karom: screens, the match against the AI or a friend on the same phone, results and the board.
import {
  P1, P2, COLOUR, LEVELS, PIECES_EACH, STEP, STRIKER, SERIES,
  newMatch, judge, step, moving, shoot, placeStriker, planShot, roundPoints, pocketed,
  newSeries, scoreBoard, nextBreaker,
} from './rules.js';
import { setMuted, unlockSound, play as playSound } from './sound.js';
import { initAppsWarga, appsWargaHaptic, inAppsWarga, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initTouchButtons } from '../../shared/touch-buttons.js';
import { initFromArked, backToArked } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import { todayKL } from '../../shared/rng.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';
import { iconSvg } from '../../shared/icons.js';

const GAME_ID = 'karom';
const board = createBoard({ game: GAME_ID }); // Papan Markah (shared/board.js)
const SCREENS = ['home', 'game', 'result', 'board'];
const K = { stats: 'karom.stats', settings: 'karom.settings', seenHelp: 'karom.seenHelp', saved: 'karom.saved' };
const MAX_STEPS = 60; // a frame never plays more than this many physics steps (a long pause)
const $ = (sel) => document.querySelector(sel);
const number = (n) => Number(n).toLocaleString('ms-MY');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }
function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

/**
 * mode: 'ai' | 'duo'; level (the AI's); format: 'papan' (one board) | 'mata' (boards to 25 points);
 * sound; buzz (vibration); view: '3d' | 'atas'.
 */
function settings() {
  const s = { mode: 'ai', level: 'sederhana', format: 'papan', sound: true, buzz: true, view: '3d', ...storeGet(K.settings, {}) };
  if (!LEVELS[s.level]) s.level = 'sederhana';
  if (!['ai', 'duo'].includes(s.mode)) s.mode = 'ai';
  if (!['papan', 'mata'].includes(s.format)) s.format = 'papan';
  if (!['3d', 'atas'].includes(s.view)) s.view = '3d';
  return s;
}

// ---------- vibration ----------

/** In AppsWarga, its own haptics; elsewhere the phone's vibration (Android: iPhones give web pages none). */
const canBuzz = () => inAppsWarga() || typeof navigator.vibrate === 'function';
const BUZZ = {
  shot: { ms: 12, haptic: ['impact', 'light'] },
  hard: { ms: 22, haptic: ['impact', 'medium'] },
  pocket: { ms: 30, haptic: ['impact', 'light'] },
  foul: { ms: [70, 60, 70], haptic: ['notification', 'warning'] },
  queen: { ms: [30, 40, 30], haptic: ['notification', 'success'] },
  win: { ms: [40, 50, 120], haptic: ['notification', 'success'] },
  lose: { ms: [90], haptic: ['notification', 'warning'] },
};
function buzz(kind) {
  const b = BUZZ[kind];
  if (!b || !settings().buzz) return;
  if (inAppsWarga()) appsWargaHaptic(...b.haptic);
  else try { navigator.vibrate?.(b.ms); } catch { /* not allowed */ }
}
const stats = () => ({ played: 0, won: 0, best: 0, ...storeGet(K.stats, {}) });

/**
 * session: { match, level, series, startedAt, phase, events, acc, lastX, recorded } — null when no
 * round is open. series: null (one board) or the match to 25 (rules.js newSeries); recorded: the
 * points of the boards already recorded in it (against the AI).
 * phase: 'aim' (a person may place and shoot) · 'ai' (the AI thinks and aims) · 'moving' (the
 * pieces run) · 'after' (the shot is judged, a pause before the next turn) · 'break' (between two
 * boards of a match).
 */
let session = null;
let lastResult = null;
let scene = null;
let timers = [];
const later = (ms) => new Promise((resolve) => { timers.push(setTimeout(resolve, ms)); });

const isAi = (s) => s.match.mode === 'ai';
const humanTurn = (s) => !isAi(s) || s.match.turn === P1;
/** "Anda" and "AI", or "Pemain 1" and "Pemain 2". */
const nameOf = (s, p) => (isAi(s) ? (p === P1 ? 'Anda' : 'AI') : `Pemain ${p + 1}`);
const colourName = (p) => (p === P1 ? 'Putih' : 'Hitam');

// ---------- routing (as in the other games: no game entry is left under home) ----------

function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
  if (name === 'game') scene?.start();
  else scene?.stop();
}

function go(name, { replace = false } = {}) {
  const hash = `#/${name}`;
  if (!name) {
    if (history.state?.up) return history.back();
    if (location.hash !== hash) history.replaceState({ ...(history.state ?? {}), up: false }, '', hash);
    return route();
  }
  if (location.hash === hash) return route();
  if (replace) history.replaceState({ ...(history.state ?? {}), up: true }, '', hash);
  else history.pushState({ up: true }, '', hash);
  route();
}

function route() {
  const name = location.hash.replace(/^#\/?/, '');
  if (name === 'main') {
    if (session) return show('game');
    // Against the AI the round goes on the board, so it needs a profile; two players don't. A
    // saved game goes on as it was set up.
    if ((savedGame()?.mode ?? settings().mode) === 'duo') return startGame();
    return withProfile(startGame, { onCancel: () => go('') });
  }
  endSession(); // leaving a round (‹ or the phone's Back) gives it up
  if (name === 'tamat' && lastResult) return renderResult();
  if (name === 'papan') return openBoard();
  renderHome();
}

// ---------- home ----------

function renderSettings() {
  const s = settings();
  setMuted(!s.sound);
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === s.mode));
  for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', String(b.dataset.level === s.level));
  $('#mode-hint').textContent = s.mode === 'ai' ? 'Markah direkodkan di papan markah' : 'Bergilir pada satu telefon; tidak direkodkan';
  $('#level-row').hidden = s.mode !== 'ai';
  $('#level-hint').textContent = `Bonus menang ${number(LEVELS[s.level].bonus)} mata${s.level === 'mudah' ? ' · panduan lantunan' : ''}`;
  for (const b of document.querySelectorAll('[data-format]')) b.setAttribute('aria-pressed', String(b.dataset.format === s.format));
  $('#format-hint').textContent = s.format === 'papan' ? 'Satu papan: masukkan semua 9 buah anda dahulu' : `Beberapa papan hingga ${SERIES.target} mata, seperti pertandingan`;
  $('#set-sound').setAttribute('aria-checked', String(s.sound));
  $('#set-sound-hint').textContent = s.sound ? 'Kesan bunyi' : 'Senyap';
  $('#set-buzz').hidden = !canBuzz();
  $('#set-buzz').setAttribute('aria-checked', String(s.buzz));
  $('#set-buzz-hint').textContent = s.buzz ? 'Bergetar bila buah masuk dan kesalahan' : 'Tiada getaran';
}

function saveSetting(key, value) {
  storeSet(K.settings, { ...settings(), [key]: value });
  renderSettings();
  appsWargaHaptic('selection');
}

function renderHome() {
  show('home');
  renderSettings();
  const s = stats();
  $('#st-best').textContent = number(s.best);
  $('#st-played').textContent = number(s.played);
  $('#st-won').textContent = number(s.won);
  // A game left unfinished (a reload, or the phone closed the page): Sambung, or start afresh.
  const g = savedGame();
  $('#btn-play').textContent = g ? 'Sambung' : 'Main';
  $('#btn-new').hidden = !g;
  $('#resume-hint').hidden = !g;
  if (g) {
    const who = g.mode === 'ai' ? `Lawan AI · ${LEVELS[g.level].name}` : '2 Pemain';
    const where = g.series ? `${SERIES.target} Mata, ${g.series.scores[P1]}–${g.series.scores[P2]}` : `${pocketed(g.match.bodies, COLOUR[P1])}–${pocketed(g.match.bodies, COLOUR[P2])} buah`;
    $('#resume-hint').textContent = `Permainan belum tamat: ${who} · ${where}`;
  }
}

// ---------- loading ----------

/** The 3D code (Three.js): fetched while the home screen shows, so Main starts at once. */
let sceneModule = null;
function loadScene() {
  sceneModule ??= import('./scene.js').catch((err) => { sceneModule = null; throw err; });
  return sceneModule;
}

async function loadEngine() {
  const mod = await loadScene();
  if (!scene) {
    scene = mod.createScene($('#km-stage'), {
      topInset: () => $('#game-status').getBoundingClientRect().bottom - $('#km-stage').getBoundingClientRect().top + 4,
      bottomInset: () => 20, // nothing below the board now: just clear of the screen's edge
      onFrame,
      bodies: () => session?.match.bodies ?? [],
      canAim: () => session?.phase === 'aim' && !document.querySelector('dialog[open]'),
      canPlace: () => session?.phase === 'aim' && !document.querySelector('dialog[open]'),
      onPlace: (x) => moveStriker(x),
      onAim: ({ power, x, y }) => { kb = null; setPower(power, { at: { x, y } }); },
      onAimEnd: playerShot,
      onTurned: renderViewButton,
      // Mudah: the guide also shows the striker's way on off a cushion.
      assist: () => !!session && isAi(session) && session.level === 'mudah',
      onGrab: () => buzz('shot'), // the striker, held, picked up to slide
    });
  }
}

// ---------- the round ----------

/**
 * The game in progress is saved at the start of every turn, and with its shot as the striker
 * goes, so a reload or the phone closing the page loses nothing (and can't undo a shot: it plays
 * out again, the same). Leaving with ‹ gives the game up.
 */
function saveGame(s, shot = null) {
  if (!s) return;
  const now = Date.now();
  storeSet(K.saved, {
    v: 1, mode: s.match.mode, level: s.level, match: s.match, series: s.series, lastX: s.lastX,
    recorded: s.recorded, elapsed: (now - s.startedAt) / 1000, matchElapsed: (now - s.matchStartedAt) / 1000,
    shot, savedAt: now,
  });
}
function savedGame() {
  const g = storeGet(K.saved, null);
  return g?.v === 1 && Array.isArray(g.match?.bodies) && !g.match.over && LEVELS[g.level] ? g : null;
}
function clearSaved() { try { localStorage.removeItem(K.saved); } catch { /* unavailable */ } }

/** "Main baharu" over a saved game: it is given up (against the AI, its points so far count, as a loss). */
function discardSaved() {
  const g = savedGame();
  clearSaved();
  if (g?.mode !== 'ai') return;
  const points = roundPoints(g.match, g.level);
  if (points <= 0) return;
  const r = { win: false, points, seconds: Math.min(86400, Math.max(1, Math.round(g.elapsed))), level: g.level, submit: { status: 'pending' } };
  saveStats(r);
  submitResult(r);
  toast(`Pusingan lama direkodkan: ${number(points)} mata`);
}

async function startGame() {
  unlockSound();
  const saved = savedGame();
  const set = settings();
  const mode = saved?.mode ?? set.mode, level = saved?.level ?? set.level;
  show('game');
  setStatus(saved ? 'Menyambung permainan…' : 'Memuatkan papan…');
  $('#game-title').textContent = 'Karom';
  $('#game-sub').textContent = '';
  try {
    await loadEngine();
  } catch (err) {
    console.error(err);
    toast('Peranti ini tidak dapat memaparkan permainan 3D.');
    return go('', { replace: true });
  }
  if (session || document.body.dataset.screen !== 'game' || location.hash !== '#/main') return;
  const now = Date.now();
  session = {
    match: saved?.match ?? newMatch(mode, P1, Math.random), level, phase: 'after', events: [], acc: 0,
    series: saved ? saved.series ?? null : set.format === 'mata' ? newSeries() : null,
    lastX: saved?.lastX ?? [0, 0], recorded: saved?.recorded ?? 0,
    startedAt: now - (saved?.elapsed ?? 0) * 1000, matchStartedAt: now - (saved?.matchElapsed ?? 0) * 1000,
  };
  if (mode === 'ai') writeShared(gameKey(GAME_ID), { ...readShared(gameKey(GAME_ID)), lastPlayedAt: now });
  $('#name-0').textContent = nameOf(session, P1);
  $('#name-1').textContent = nameOf(session, P2);
  renderSub();
  // The frame carries the hub's name at the far edge and the player's at the near one.
  scene.carve({ top: 'Arked Warga', bottom: loadProfile()?.nickname ?? '' });
  scene.setView(set.view, true);
  scene.setViewer(mode === 'duo' ? session.match.turn : P1, true);
  scene.snapBodies(session.match.bodies);
  scene.start();
  renderTally();
  if (saved?.shot) launch(saved.shot); // a shot was on its way when the page went: it plays out
  else nextTurn();
}

/** Ends the round on the way out. Against the AI, pieces already in still count (as a loss). */
function endSession() {
  for (const t of timers) clearTimeout(t);
  timers = [];
  kb = null;
  setPower(0, { hide: true });
  if (scene) { scene.cancelAim(); scene.hideAim(); scene.setTurn(false); }
  const s = session;
  session = null;
  if ($('#dlg-break').open) $('#dlg-break').close();
  if (!s) return;
  clearSaved();
  if (isAi(s) && !s.match.over) {
    const points = roundPoints(s.match, s.level);
    if (points > 0) {
      const r = { win: false, points, seconds: secondsOf(s), level: s.level, submit: { status: 'pending' } };
      saveStats(r);
      submitResult(r);
      toast(`Pusingan direkodkan: ${number(points)} mata`);
    }
  }
}

const secondsOf = (s, from = s.startedAt) => Math.min(86400, Math.max(1, Math.round((Date.now() - from) / 1000)));

function setStatus(text, who = null) {
  const el = $('#game-status');
  el.textContent = text;
  el.dataset.who = who == null ? '' : String(who);
}

/** Under the title: the opponent and level, and in a match to 25 the board and the score. */
function renderSub() {
  const s = session;
  if (!s) return;
  const who = isAi(s) ? (s.series ? LEVELS[s.level].name : `Lawan AI · ${LEVELS[s.level].name}`) : '2 Pemain';
  $('#game-sub').textContent = s.series
    ? `${who} · Papan ${s.series.boards.length + 1} · ${s.series.scores[P1]}–${s.series.scores[P2]}`
    : who;
}

/** Each side's men in, the Queen by whoever has (or is covering) her, the side to play. */
function renderTally() {
  const s = session;
  if (!s) return;
  const { match } = s;
  for (const p of [P1, P2]) {
    $(`#count-${p}`).textContent = `${pocketed(match.bodies, COLOUR[p])}/${PIECES_EACH}`;
    const q = $(`#queen-${p}`);
    q.hidden = match.queen.by !== p || match.queen.state === 'board';
    q.classList.toggle('pending', match.queen.state === 'pending');
    q.title = match.queen.state === 'pending' ? 'Queen: perlu ditutup' : 'Queen';
    $(`#side-${p}`).classList.toggle('on', !match.over && match.turn === p);
  }
  if (isAi(s)) $('#game-title').textContent = `${number(s.recorded + (match.over ? 0 : roundPoints(match, s.level)))} mata`;
}

function setPower(p, { at = null, hide = false } = {}) {
  const v = Math.max(0, Math.min(1, p));
  const gauge = $('#km-gauge');
  if (hide) { gauge.hidden = true; return; }
  if (at) {
    const box = $('#km-stage').getBoundingClientRect();
    const left = at.x + 40 + 48 + 4 < box.width ? at.x + 40 : at.x - 40 - 48;
    gauge.style.left = `${Math.max(4, left)}px`;
    gauge.style.top = `${Math.max(4, Math.min(box.height - 176, at.y - 90))}px`;
    gauge.hidden = false;
  }
  const pct = Math.round(v * 100);
  $('#km-gauge-fill').style.clipPath = `inset(${(100 - v * 100).toFixed(2)}% 0 0 0 round 6px)`;
  gauge.style.setProperty('--p', v.toFixed(3));
  $('#km-gauge-pct').textContent = `${pct}%`;
  gauge.setAttribute('aria-valuenow', String(pct));
}

/** The person slides the striker along their baseline (it skips past pieces in the way). */
function moveStriker(x) {
  const s = session;
  if (s?.phase !== 'aim') return;
  s.lastX[s.match.turn] = placeStriker(s.match.bodies, s.match.turn, x);
  scene.setBodies(s.match.bodies);
  if (kb) kbShow();
}

// ---------- aiming with the keyboard ----------

/**
 * The keyboard's aim while it is being set: a (radians from straight ahead, + to the player's
 * right) and power 0–1. A / D turn it, W / S (or ↑ ↓) set the power, Space or Enter shoots, Esc
 * lets it go. null when not in use.
 */
let kb = null;
function kbShow() {
  const s = session;
  if (!kb || s?.phase !== 'aim') return null;
  const ahead = s.match.turn === P1 ? -1 : 1; // straight ahead along z: up the board for Pemain 1
  const dx = -ahead * Math.sin(kb.a), dz = ahead * Math.cos(kb.a);
  scene.showAim(dx, dz, kb.power);
  setPower(kb.power, { at: scene.strikerOnScreen() });
  return { dx, dz, power: kb.power };
}
function kbClear() {
  if (!kb) return;
  kb = null;
  scene?.hideAim();
  setPower(0, { hide: true });
}

function nextTurn() {
  const s = session;
  if (!s) return;
  const m = s.match;
  if (m.over) return boardOver();
  kbClear();
  if (!isAi(s)) scene.setViewer(m.turn); // each player shoots from their own side
  s.lastX[m.turn] = placeStriker(m.bodies, m.turn, s.lastX[m.turn]);
  scene.setBodies(m.bodies);
  renderTally();
  saveGame(s);
  if (humanTurn(s)) {
    s.phase = 'aim';
    scene.setTurn(true);
    const queenNote = m.queen.state === 'pending' && m.queen.by === m.turn ? ' Tutup Queen dengan buah sendiri!' : '';
    setStatus(isAi(s) ? `Giliran anda.${queenNote || ' Seret striker ke tepi untuk alih; tarik ke belakang dan lepas.'}` : `Giliran ${nameOf(s, m.turn)} (${colourName(m.turn)}).${queenNote}`, m.turn);
    playSound('turn');
    return;
  }
  s.phase = 'ai';
  scene.setTurn(false);
  setStatus('AI sedang berfikir…', P2);
  aiTurn(s);
}

/** The AI plans (rules.js planShot), slides its striker into place, then aims with its guide. */
async function aiTurn(s) {
  await later(60); // let the status show before the planning
  if (session !== s) return;
  const t0 = performance.now();
  const shot = planShot(s.match, s.level);
  await later(Math.max(0, 650 - (performance.now() - t0)));
  if (session !== s) return;
  const bodies = s.match.bodies;
  const from = bodies[0].x;
  const slideMs = reduceMotion() ? 0 : Math.min(600, Math.abs(shot.x - from) * 120);
  await animate(slideMs, (t) => {
    placeStriker(bodies, P2, from + (shot.x - from) * (1 - (1 - t) ** 3));
    scene.setBodies(bodies);
  }, s);
  if (session !== s) return;
  s.lastX[P2] = placeStriker(bodies, P2, shot.x);
  scene.setBodies(bodies);
  setStatus('AI membidik…', P2);
  const at = scene.strikerOnScreen();
  await animate(reduceMotion() ? 200 : 750, (t) => {
    const p = shot.power * (1 - (1 - t) ** 3);
    scene.showAim(shot.dx, shot.dz, p);
    setPower(p, { at });
  }, s);
  if (session !== s) return;
  await later(220);
  if (session !== s) return;
  scene.hideAim();
  setPower(0, { hide: true });
  launch(shot);
}

function animate(ms, fn, s) {
  if (ms <= 0) { fn(1); return Promise.resolve(); }
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now) => {
      if (session !== s) return resolve();
      const t = Math.min(1, (now - start) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
}

/** The slingshot (or the keyboard) let go: a shot, or (null) a cancelled pull. */
function playerShot(shot) {
  setPower(0, { hide: true });
  const s = session;
  if (!shot || s?.phase !== 'aim') return;
  unlockSound();
  buzz(shot.power > 0.6 ? 'hard' : 'shot');
  launch(shot);
}

function launch(shot) {
  const s = session;
  kb = null;
  saveGame(s, { dx: shot.dx, dz: shot.dz, power: shot.power }); // before it moves: a reload plays it again
  shoot(s.match.bodies, shot.dx, shot.dz, shot.power);
  playSound('flick', shot.power);
  scene.setTurn(false);
  s.phase = 'moving';
  s.events = [];
  s.acc = 0;
  setStatus(`${nameOf(s, s.match.turn)} menjentik…`, s.match.turn);
}

/** Each frame: the physics catches up in fixed steps; the sounds (and feel) of what happened. */
function onFrame(dt) {
  const s = session;
  if (s?.phase !== 'moving') return;
  s.acc += dt;
  const n = Math.min(MAX_STEPS * 4, Math.floor(s.acc / STEP));
  s.acc -= n * STEP;
  const events = [];
  for (let k = 0; k < n && moving(s.match.bodies); k++) step(s.match.bodies, events);
  for (const e of events) {
    if (e.type === 'hit') playSound('clack', e.n);
    else if (e.type === 'wall') playSound('wall', e.n);
    else if (e.type === 'pocket') {
      playSound('pocket');
      if (e.kind !== STRIKER && humanTurn(s)) buzz('pocket');
    }
  }
  s.events.push(...events);
  scene.setBodies(s.match.bodies);
  if (events.some((e) => e.type === 'pocket')) renderTally();
  if (!moving(s.match.bodies)) endShot(s);
}

async function endShot(s) {
  s.phase = 'after';
  const m = s.match;
  const shooter = m.turn;
  const r = judge(m, s.events);
  scene.setBodies(m.bodies);
  renderTally();
  const who = nameOf(s, shooter);
  const mineSide = !isAi(s) || shooter === P1;
  let text;
  if (r.foul) {
    text = `Kesalahan! Striker masuk lubang.${r.returned ? ` ${r.returned} buah kembali ke tengah.` : ''}`;
    playSound('foul');
    if (mineSide) buzz('foul');
  } else if (r.queen === 'covered') {
    text = `${who} menutup Queen!`;
    playSound('queen');
    if (mineSide) buzz('queen');
  } else if (r.queen === 'pending') {
    text = 'Queen masuk! Tutup dengan buah sendiri pada pukulan ini.';
    playSound('queen');
  } else if (r.queen === 'returned') {
    text = m.queen.state === 'board' && r.mine === 0 && pocketed(m.bodies, COLOUR[shooter]) === 0 ? 'Queen kembali ke tengah: masukkan buah sendiri dahulu.' : 'Queen tidak ditutup: kembali ke tengah.';
  } else if (r.lastBack) {
    text = 'Buah terakhir kembali ke tengah: tutup Queen dahulu.';
  } else if (r.mine) {
    text = `${r.mine} buah ${colourName(shooter)} masuk. Main lagi!`;
  } else if (r.theirs) {
    text = `Buah ${colourName(1 - shooter)} masuk: dikira untuk lawan.`;
  } else {
    text = 'Tiada buah masuk.';
  }
  setStatus(text, shooter);
  await later(m.over ? 500 : r.foul || r.queen || r.lastBack ? 1500 : 900);
  if (session !== s) return;
  nextTurn();
}

// ---------- the end of a board, and of the match ----------

/**
 * A board is over. Against the AI it is recorded at once (each board of a match to 25 is a round
 * on the board, as a single board is). In a match to 25 it is scored, and unless the match is
 * over, the next board is set up behind a look at the score.
 */
function boardOver() {
  const s = session;
  const m = s.match;
  const ai = isAi(s);
  scene.setTurn(false);
  let board = null;
  if (ai) {
    board = { win: m.winner === P1, points: roundPoints(m, s.level), seconds: secondsOf(s), level: s.level, submit: { status: 'pending' } };
    saveStats(board);
    submitResult(board);
    s.recorded += board.points;
    renderTally();
  }
  if (!s.series) return finishMatch(s, board);
  const scored = scoreBoard(s.series, m);
  if (s.series.over) return finishMatch(s, board);
  // The next board, ready (and saved) while the score shows.
  const n = s.series.boards.length;
  s.match = newMatch(m.mode, nextBreaker(s.series), Math.random);
  s.lastX = [0, 0];
  s.startedAt = Date.now();
  s.phase = 'break';
  saveGame(s);
  const mine = !ai || scored.winner === P1;
  playSound(mine ? 'win' : 'lose');
  if (mine) buzz('queen');
  setStatus(`${nameOf(s, scored.winner)} memenangi papan ${n}.`, scored.winner);
  timers.push(setTimeout(() => { if (session === s) openBreak(s, scored, n); }, 900));
}

/** Between two boards of a match to 25: who won the board, its points, the score, who breaks next. */
function openBreak(s, scored, n) {
  const next = s.match.turn;
  $('#brk-title').textContent = `Papan ${n}: ${nameOf(s, scored.winner)} menang`;
  $('#brk-points').textContent = `+${scored.points} mata${scored.queen ? ` (Queen +${SERIES.queen})` : ''}`;
  $('#brk-score-0').textContent = String(s.series.scores[P1]);
  $('#brk-score-1').textContent = String(s.series.scores[P2]);
  $('#brk-name-0').textContent = nameOf(s, P1);
  $('#brk-name-1').textContent = nameOf(s, P2);
  $('#brk-next').textContent = `Siapa capai ${SERIES.target} mata dahulu menang. Papan ${n + 1}: ${nameOf(s, next)} mula.`;
  $('#dlg-break').showModal();
}
/** The next board: when the score is put away (its button, or Esc). */
function startBoard() {
  const s = session;
  if (s?.phase !== 'break') return;
  s.phase = 'after';
  scene.snapBodies(s.match.bodies);
  if (isAi(s)) scene.setViewer(P1, true);
  renderSub();
  renderTally();
  nextTurn();
}

function finishMatch(s, board) {
  const m = s.match;
  const ai = isAi(s);
  const series = s.series;
  const winner = series ? series.winner : m.winner;
  const win = ai ? winner === P1 : true;
  clearSaved();
  // The last board's record (so "Cuba semula" sends it again), with what the result shows.
  lastResult = Object.assign(board ?? { submit: { status: 'duo' } }, {
    ai, win, winner, level: s.level,
    total: ai ? s.recorded : 0,
    time: series ? secondsOf(s, s.matchStartedAt) : secondsOf(s),
    counts: [pocketed(m.bodies, COLOUR[P1]), pocketed(m.bodies, COLOUR[P2])],
    names: [nameOf(s, P1), nameOf(s, P2)],
    series: series ? { scores: [...series.scores], boards: series.boards.length } : null,
  });
  playSound(win ? 'win' : 'lose');
  buzz(win ? 'win' : 'lose');
  setStatus(ai ? (win ? 'Anda menang!' : 'AI menang.') : `${nameOf(s, winner)} menang!`, winner);
  renderTally();
  session = null;
  timers.push(setTimeout(() => {
    if (document.body.dataset.screen === 'game' && !session) go('tamat', { replace: true });
  }, 1400));
}

// ---------- result ----------

function saveStats(r) {
  const t = stats();
  t.played++;
  if (r.win) t.won++;
  t.best = Math.max(t.best, r.points);
  storeSet(K.stats, t);
}

function renderResult() {
  const r = lastResult;
  show('result');
  $('#res-title').textContent = r.ai ? (r.win ? 'Anda Menang!' : 'AI Menang') : `${r.names[r.winner]} Menang!`;
  $('#res-detail').textContent = r.series
    ? `${r.names[0]} ${r.series.scores[0]} – ${r.series.scores[1]} ${r.names[1]}`
    : `${r.names[0]} ${r.counts[0]}/9 – ${r.counts[1]}/9 ${r.names[1]}`;
  const format = r.series ? ` · ${SERIES.target} Mata · ${r.series.boards} papan` : '';
  $('#res-level').textContent = `${r.ai ? `Tahap ${LEVELS[r.level].name}` : '2 Pemain'}${format}`;
  $('#res-score').textContent = r.ai ? number(r.total) : '';
  $('#res-score').hidden = !r.ai;
  $('#res-time').textContent = `Masa ${lb.formatDuration(r.time)}`;
  renderSubmit();
}

function renderSubmit() {
  if (!lastResult || document.body.dataset.screen !== 'result') return;
  const r = lastResult, box = $('#res-submit');
  box.replaceChildren();
  box.className = 'res-submit';
  const st = r.submit.status;
  box.textContent = st === 'duo' ? 'Permainan dua pemain tidak direkodkan.'
    : st === 'offline' ? 'Papan markah belum dikonfigurasi. Markah disimpan dalam peranti ini sahaja.'
      : st === 'sending' || st === 'pending' ? 'Menghantar markah…'
        : st === 'done' ? 'Markah direkodkan.'
          : `Gagal menghantar: ${r.submit.message}`;
  if (st === 'done') box.classList.add('ok');
  if (st === 'error') {
    box.classList.add('err');
    const retry = h('button', 'btn btn-link', 'Cuba semula');
    retry.type = 'button';
    retry.addEventListener('click', () => submitResult(r));
    box.append(retry);
  }
}

async function submitResult(r) {
  if (r.sending) return;
  const profile = loadProfile();
  if (!profile || !lb.boardsConfigured()) { r.submit = { status: 'offline' }; renderSubmit(); return; }
  r.sending = true;
  r.submit = { status: 'sending' };
  renderSubmit();
  try {
    await lb.recordRound({ game: GAME_ID, profile, points: r.points, seconds: r.seconds, date: todayKL() });
    r.submit = { status: 'done' };
  } catch (err) {
    r.submit = { status: 'error', message: err.code === '54000' ? 'Terlalu cepat. Tunggu sebentar.' : err.message };
  } finally {
    r.sending = false;
    if (lastResult === r) renderSubmit();
    else if (r.submit.status === 'error') toast(`Markah ${number(r.points)} gagal dihantar.`);
  }
}

// ---------- leaderboard ----------

function openBoard() { show('board'); board.open(); } // shared/board.js: always opens on Hari Ini

// ---------- wiring ----------

function toggleView() {
  if (!scene) return;
  const view = scene.view === '3d' ? 'atas' : '3d';
  scene.setView(view);
  saveSetting('view', view);
  renderViewButton();
}
/** 3D or Atas; once the 3D view has been dragged round, ↺ (back to where it starts) instead. */
function renderViewButton() {
  const view = scene?.view ?? settings().view;
  const turned = !!scene?.turned;
  const btn = $('#btn-view');
  btn.classList.toggle('turned', turned);
  $('#view-label').textContent = view === '3d' ? '3D' : 'Atas';
  btn.setAttribute('aria-label', turned ? 'Pandangan asal' : view === '3d' ? 'Paparan dari atas' : 'Paparan 3D');
}
function viewButton() {
  if (scene?.turned) scene.resetView();
  else toggleView();
}

function init() {
  initFromArked();
  initTouchButtons();
  initAppsWarga();
  initProfile();
  for (const id of ['#queen-0', '#queen-1']) $(id).innerHTML = iconSvg('crown');
  const help = () => $('#dlg-help').showModal();
  $('#btn-help').addEventListener('click', help);
  $('#btn-game-help').addEventListener('click', help);
  $('#help-close').addEventListener('click', () => $('#dlg-help').close());
  $('#btn-hub').addEventListener('click', backToArked);
  $('#btn-close-app').addEventListener('click', closeMiniApp);
  $('#btn-version').addEventListener('click', () => { $('#btn-version').disabled = true; toast('Memuat semula…'); hardReload(); });

  for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => saveSetting('mode', b.dataset.mode));
  for (const b of document.querySelectorAll('[data-level]')) b.addEventListener('click', () => saveSetting('level', b.dataset.level));
  for (const b of document.querySelectorAll('[data-format]')) b.addEventListener('click', () => saveSetting('format', b.dataset.format));
  $('#set-sound').addEventListener('click', () => { saveSetting('sound', !settings().sound); unlockSound(); playSound('clack', 10); });
  $('#set-buzz').addEventListener('click', () => { saveSetting('buzz', !settings().buzz); buzz('pocket'); });
  window.addEventListener('appswargaReady', renderSettings); // AppsWarga's haptics may turn up late

  $('#btn-play').addEventListener('click', () => go('main'));
  $('#btn-new').addEventListener('click', () => { discardSaved(); renderHome(); go('main'); });
  $('#brk-go').addEventListener('click', () => $('#dlg-break').close());
  $('#brk-quit').addEventListener('click', () => { $('#dlg-break').close(); go(''); });
  $('#dlg-break').addEventListener('close', startBoard);
  $('#btn-board').addEventListener('click', () => go('papan'));
  $('#btn-quit').addEventListener('click', () => go(''));
  $('#btn-view').addEventListener('click', viewButton);

  $('#res-home').addEventListener('click', () => go(''));
  $('#res-again').addEventListener('click', () => go('main', { replace: true }));
  $('#res-board').addEventListener('click', () => go('papan'));
  $('#btn-board-back').addEventListener('click', () => go(''));

  // The whole game by keyboard: ← → slide the striker; A D turn the aim, W S (or ↑ ↓) set the
  // power, Space or Enter shoots, Esc lets the aim go (Shift for small steps throughout); V turns
  // the view between 3D and from above; 0 puts a turned 3D view back.
  document.addEventListener('keydown', (e) => {
    if (document.body.dataset.screen !== 'game' || document.querySelector('dialog[open]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const s = session;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const aiming = s?.phase === 'aim' && scene;
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[key];
    const turn = { a: -1, d: 1 }[key];
    const push = { w: 1, s: -1, ArrowUp: 1, ArrowDown: -1 }[key];
    if (dir && aiming) {
      e.preventDefault();
      const flip = scene.flip;
      moveStriker(s.match.bodies[0].x + dir * flip * (e.shiftKey ? 0.05 : 0.3));
    } else if ((turn || push) && aiming) {
      e.preventDefault();
      scene.cancelAim();
      kb ??= { a: 0, power: 0.5 };
      if (turn) kb.a = Math.max(-3.1, Math.min(3.1, kb.a + (turn * (e.shiftKey ? 0.25 : 1.5) * Math.PI) / 180));
      if (push) kb.power = Math.max(0.05, Math.min(1, kb.power + push * (e.shiftKey ? 0.01 : 0.05)));
      kbShow();
    } else if ((key === ' ' || key === 'Enter') && aiming && kb && !e.target.closest?.('button')) {
      e.preventDefault();
      const shot = kbShow();
      scene.hideAim();
      playerShot(shot);
    } else if (key === 'Escape' && kb) {
      e.preventDefault();
      kbClear();
    } else if (key === 'v') toggleView();
    else if (key === '0' || key === 'Home') { e.preventDefault(); scene?.resetView(); }
  });
  window.addEventListener('hashchange', route);
  renderViewButton();
  if (!storeGet(K.seenHelp, false)) {
    storeSet(K.seenHelp, true);
    help();
  }
  route();
  requestAnimationFrame(() => notifyAppReady());
  setTimeout(() => loadScene().catch(() => {}), 800);
}

init();
