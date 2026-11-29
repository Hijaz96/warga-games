// Lif Fakulti: screens, the game loop, tapping floors, the daily challenge, results and the board.
// The rules are in rules.js (pure, unit-tested); this file only drives them and draws.
import {
  createGame, step, tap, end, clockText, load, powered,
  DT, FLOORS, TOP, LIVES, CAPACITY, DAILY_SECONDS, POWERS,
} from './rules.js';
import { createFx, drawScene, layout, floorAt, say, ripple, leave } from './scene.js';
import { setMuted, unlockSound, play as playSound } from './sound.js';
import { hashString, randomSeed, todayKL } from '../../shared/rng.js';
import { initAppsWarga, appsWargaHaptic, appsWargaShare, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked, shareUrl } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';

const GAME_ID = 'lif';
const TITLE = 'Lif Fakulti';
const PROGRESS_KEY = gameKey(GAME_ID);
const board = createBoard({ game: GAME_ID }); // Papan Markah (shared/board.js)
const SCREENS = ['home', 'game', 'result', 'board'];
const K = { stats: 'lif.stats', settings: 'lif.settings', daily: 'lif.daily' };
const $ = (sel) => document.querySelector(sel);

const THANKS = ['Terima kasih!', 'Sempat!', 'Fuh, tak lewat!', 'Laju!', 'Mantap!'];
const HUFF = ['Naik tangga!', 'Lambatnya!', 'Tak apa, jalan kaki!', 'Lewat dah ni!'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }

const dailySeed = (date) => hashString(`lif:${date}`);
const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };
const settings = () => ({ sound: true, ...storeGet(K.settings, {}) });
const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });

/** session: { g, fx, daily, date, phase: 'ready'|'running'|'paused'|'over', acc, lastTs, leaving } */
let session = null;
let lastResult = null;
let rafId = 0;
let toastTimer = 0;
let saveTimer = 0;
let view = { w: 300, h: 300, dpr: 1 };

// ---------- helpers ----------

function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

const fmt = (n) => Number(n).toLocaleString('ms-MY');
const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- routing (as in the other games: no game entry is left under home) ----------

function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
}

function go(path, replace = false) {
  const target = `#/${path}`;
  if (!path) {
    if (history.state?.up) return history.back();
    if (location.hash !== target) history.replaceState({ ...(history.state ?? {}), up: false }, '', target);
    return route();
  }
  if (location.hash === target) return route();
  if (replace) history.replaceState({ ...(history.state ?? {}), up: true }, '', target);
  else history.pushState({ up: true }, '', target);
  route();
}

function route() {
  const path = location.hash.replace(/^#\/?/, '');
  if (path === 'harian' || path === 'bebas') {
    if (session) return show('game');
    return withProfile(path === 'harian' ? startDaily : startFree);
  }
  // The phone's Back during Cabaran Harian: stay, and ask first (one try a day).
  if (session?.daily && !session.g.over && !session.leaving) {
    history.pushState({ up: true }, '', '#/harian');
    pause();
    return askLeaveDaily();
  }
  leaveRound();
  if (path === 'tamat' && lastResult) return renderResult();
  if (path === 'papan') return openBoard();
  renderHome();
}

// ---------- home ----------

function renderSound() {
  const on = settings().sound;
  $('#set-sound').setAttribute('aria-checked', String(on));
  $('#set-sound-hint').textContent = on ? 'Kesan bunyi' : 'Senyap';
  setMuted(!on);
}

function renderHome() {
  show('home');
  renderSound();
  $('#daily-date').textContent = new Intl.DateTimeFormat('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
  const d = todaysDaily();
  if (d?.status === 'done') {
    $('#daily-status').textContent = `Selesai: ${fmt(d.result.points)} mata, ${fmt(d.result.delivered)} orang dihantar. Cabaran baharu esok!`;
    $('#btn-daily').textContent = 'Keputusan';
  } else {
    $('#daily-status').textContent = 'Orang yang sama untuk semua pemain hari ini. 7:30 hingga 8:00, satu cubaan.';
    $('#btn-daily').textContent = 'Main';
  }
}

/** Tells Arked Warga what was played (arked.game.lif): when, and today's Cabaran Harian. */
function recordProgress(daily) {
  const prev = readShared(PROGRESS_KEY);
  const keep = prev?.daily?.date === todayKL() ? prev.daily : null;
  writeShared(PROGRESS_KEY, { lastPlayedAt: Date.now(), daily: daily === undefined ? keep : daily });
}

// ---------- the round ----------

function startDaily() {
  const d = todaysDaily();
  if (d?.status === 'done') {
    lastResult = { ...d.result, submit: { status: 'saved' } };
    return go('tamat', true);
  }
  const date = todayKL();
  recordProgress({ date, status: 'playing' });
  startRound({ daily: true, date, seed: dailySeed(date) });
  saveDailyProgress();
}

function startFree() {
  recordProgress();
  startRound({ daily: false, date: null, seed: randomSeed() });
}

function startRound({ daily, date, seed }) {
  stopLoop();
  session = { g: createGame({ seed, daily }), fx: createFx(), daily, date, phase: 'ready', acc: 0, lastTs: 0, leaving: false };
  show('game');
  $('#game-title').textContent = daily ? 'Cabaran Harian' : 'Main Bebas';
  $('#tip').hidden = false;
  fitCanvas();
  renderHud();
  draw(0);
  const card = h('div');
  card.append(
    h('p', 'lf-level', daily ? 'Cabaran Harian · 07:30 → 08:00' : `Main Bebas · ${LIVES} 💛`),
    h('h2', null, daily ? 'Kelas pukul 8!' : 'Pagi sibuk'),
    h('p', null, daily
      ? 'Semua orang nak sampai sebelum kelas mula. Hantar seramai mungkin!'
      : 'Orang makin ramai setiap minit. Berapa lama anda boleh bertahan?'),
  );
  const btn = h('button', 'btn btn-gold', 'Buka pintu');
  btn.type = 'button';
  btn.addEventListener('click', resume);
  card.append(btn);
  overlay(card);
  btn.focus();
}

/** Cabaran Harian: the score so far is kept on the phone, so a try cut off by closing the app still counts. */
function saveDailyProgress() {
  const s = session;
  if (!s?.daily || s.g.over) return;
  storeSet(K.daily, { date: s.date, status: 'playing', result: resultOf(s, 'closed') });
}

/**
 * Opening the game with today's Cabaran Harian still marked as playing means it was cut off
 * (the app closed, the page reloaded): it counts as today's try, with the score it had.
 */
function settleClosedDaily() {
  const d = todaysDaily();
  if (d?.status !== 'playing' || session) return;
  record({ ...d.result, date: d.date, daily: true, reason: 'closed' });
  toast('Cabaran Harian yang terhenti tadi telah direkodkan.');
}

function resume() {
  const s = session;
  if (!s || !['ready', 'paused'].includes(s.phase)) return;
  unlockSound();
  if (s.phase === 'ready') playSound('go');
  s.phase = 'running';
  s.lastTs = 0;
  s.acc = 0;
  overlay(null);
  clearInterval(saveTimer);
  if (s.daily) saveTimer = setInterval(saveDailyProgress, 2000);
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

function pause() {
  const s = session;
  if (s?.phase !== 'running') return;
  s.phase = 'paused';
  saveDailyProgress();
  playSound('rest');
  const card = h('div');
  card.append(h('h2', null, 'Rehat'), h('p', null, `${clockText(s.g.t)} · ${s.g.lives} 💛 · ${fmt(s.g.score)} mata`));
  const btn = h('button', 'btn btn-gold', 'Sambung');
  btn.type = 'button';
  btn.addEventListener('click', resume);
  const endBtn = h('button', 'btn btn-ghost', 'Tamatkan & rekod markah');
  endBtn.type = 'button';
  endBtn.addEventListener('click', () => finish('quit'));
  const row = h('div', 'lf-dialog-actions');
  row.append(btn, endBtn);
  card.append(row);
  overlay(card);
}

function overlay(card) {
  $('#overlay').hidden = !card;
  $('#overlay-card').replaceChildren(...(card ? [card] : []));
}

function stopLoop() {
  cancelAnimationFrame(rafId);
  clearInterval(saveTimer);
}

/** Leaving the game screen: Cabaran Harian counts as played; Main Bebas is recorded if it has points. */
function leaveRound() {
  const s = session;
  if (!s) return;
  // A round that just ended (its result still to show) is kept too.
  if (!s.finished && (s.g.over || s.daily || s.g.score > 0)) finish(s.g.over ? s.g.reason : 'quit', { navigate: false });
  stopLoop();
  session = null;
}

/** ‹ during a round: Cabaran Harian asks first. */
function quitRound() {
  if (session?.daily && !session.g.over) {
    pause();
    return askLeaveDaily();
  }
  go('');
}

function askLeaveDaily() {
  const dlg = $('#dlg-leave');
  if (!dlg.open) dlg.showModal();
}

/** Fixed-step loop: the rules always move in steps of DT, whatever the frame rate. */
function loop(ts) {
  const s = session;
  if (!s) return;
  const dt = s.lastTs ? Math.min(ts - s.lastTs, 100) / 1000 : 0;
  s.lastTs = ts;
  if (s.phase === 'running') {
    s.acc += dt;
    while (s.acc >= DT && s.phase === 'running') {
      s.acc -= DT;
      for (const e of step(s.g)) onEvent(e);
    }
  }
  renderHud();
  draw(dt);
  if (session === s && s.phase === 'running') rafId = requestAnimationFrame(loop);
}

function onEvent(e) {
  const s = session;
  const L = layout(view.w, view.h);
  const at = (p) => s.fx.pos.get(p.id) ?? { x: L.hallX + 20, y: L.feet(p.from) };
  switch (e.type) {
    case 'arrive':
      playSound('ding');
      break;
    case 'doors':
      playSound('doors');
      break;
    case 'board':
      playSound('board');
      $('#tip').hidden = true;
      break;
    case 'deliver': {
      const d = at(e.person);
      say(s.fx, d.x, d.y - L.person - 6, `+${e.points}`, '#ffd54a');
      if (Math.random() < 0.25) say(s.fx, d.x + 30, d.y - L.person - 24, pick(THANKS), '#fff');
      leave(s.fx, L, e.person, { angry: false });
      playSound('deliver');
      break;
    }
    case 'angry': {
      const d = at(e.person);
      say(s.fx, Math.min(view.w - 50, d.x + 20), d.y - L.person - 8, pick(HUFF), '#ff8a80');
      leave(s.fx, L, e.person, { angry: true });
      playSound('angry');
      appsWargaHaptic('notification', 'error');
      const lives = $('#lives');
      lives.classList.remove('shake');
      void lives.offsetWidth;
      lives.classList.add('shake');
      break;
    }
    case 'full': {
      const car = layout(view.w, view.h);
      say(s.fx, car.shaftX + car.shaftW / 2, car.feet(s.g.lift.pos) - car.fh, 'Penuh!', '#ff8a80');
      playSound('full');
      break;
    }
    case 'item':
      playSound('item');
      break;
    case 'power': {
      const P = POWERS[e.kind];
      const text = e.kind === 'nyawa' ? (e.bonus ? `💛 Penuh! +${e.bonus}` : '+1 💛') : `${P.icon} ${P.name}!`;
      say(s.fx, L.shaftX + L.shaftW / 2, L.feet(e.floor) - L.fh - 4, text, '#ffd54a');
      playSound('power');
      appsWargaHaptic('notification', 'success');
      break;
    }
    case 'power-end':
      playSound('powerEnd');
      break;
    case 'over':
      s.phase = 'over';
      if (e.reason === 'time') {
        playSound('bell');
        say(s.fx, view.w / 2, view.h / 2, '08:00 · Kelas mula!', '#ffd54a');
      } else {
        playSound('over');
        say(s.fx, view.w / 2, view.h / 2, 'Semua dah naik tangga…', '#ff8a80');
      }
      appsWargaHaptic('notification', e.reason === 'time' ? 'success' : 'warning');
      // Let the last moment show, then the result.
      setTimeout(() => session === s && finish(e.reason), 1400);
      // Keep drawing the walk-offs until then.
      (function tail(ts0) {
        const tick = (ts) => {
          if (session !== s) return;
          const dt = Math.min(ts - ts0, 100) / 1000;
          ts0 = ts;
          draw(dt);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      })(performance.now());
      break;
  }
}

/** What the result screen and the board need from a round. */
function resultOf(s, reason) {
  const g = s.g;
  return {
    daily: s.daily,
    date: s.date,
    points: g.score,
    delivered: g.delivered,
    angry: g.angry,
    seconds: Math.max(1, Math.ceil(g.t)),
    clock: clockText(g.t),
    reason,
  };
}

/** Keeps a finished round: stats, today's Cabaran Harian, Arked Warga's progress, the board. */
function record(result) {
  const t = stats();
  const best = result.points > t.best;
  t.played += 1;
  t.best = Math.max(t.best, result.points);
  storeSet(K.stats, t);
  if (result.daily) {
    storeSet(K.daily, { date: result.date, status: 'done', result });
    recordProgress({ date: result.date, status: 'done', won: result.reason === 'time', score: result.points });
  }
  const send = result.daily || result.points > 0;
  lastResult = { ...result, best: best && result.points > 0, submit: { status: send ? 'pending' : 'skipped' } };
  if (send) submitResult(lastResult);
}

function finish(reason, { navigate = true } = {}) {
  const s = session;
  if (!s || s.finished) return;
  s.finished = true;
  if (!s.g.over) end(s.g, reason);
  stopLoop();
  if ($('#dlg-leave').open) $('#dlg-leave').close();
  record(resultOf(s, reason));
  if (navigate) {
    session = null;
    go('tamat', true);
  }
}

// ---------- drawing ----------

function fitCanvas() {
  const stage = $('#stage');
  const w = stage.clientWidth;
  const hgt = stage.clientHeight;
  if (!w || !hgt) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = $('#building');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(hgt * dpr);
  view = { w, h: hgt, dpr };
}

function draw(dt) {
  if (!session) return;
  drawScene($('#building').getContext('2d'), view, session.g, session.fx, performance.now(), dt);
}

function renderHud() {
  const s = session;
  if (!s) return;
  const g = s.g;
  $('#game-sub').textContent = `${fmt(g.score)} mata`;
  $('#delivered').textContent = fmt(g.delivered);
  $('#clock').textContent = clockText(g.t);
  $('#clock-wrap').classList.toggle('soon', s.daily && g.t > DAILY_SECONDS - 30 && !g.over);
  const running = ['laju', 'teh'].filter((k) => powered(g, k)).map((k) => `${POWERS[k].icon} ${Math.ceil(g.power[k] - g.t)}`);
  const chip = $('#power');
  chip.hidden = !running.length;
  if (running.length) chip.textContent = running.join(' · ');
  const lives = $('#lives');
  if (lives.dataset.n !== String(g.lives)) {
    lives.dataset.n = String(g.lives);
    lives.replaceChildren(...Array.from({ length: LIVES }, (_, i) => h('span', i < g.lives ? null : 'lost', '💛')));
    lives.setAttribute('aria-label', `Kesabaran: ${g.lives} daripada ${LIVES}`);
  }
}

// ---------- controls ----------

function tapFloor(floor) {
  const s = session;
  if (!s || s.g.over) return;
  unlockSound();
  if (s.phase === 'ready') resume();
  if (s.phase !== 'running') return;
  const what = tap(s.g, floor);
  if (what === 'none') return;
  ripple(s.fx, floor);
  playSound(what === 'cancel' ? 'cancel' : 'tap');
  appsWargaHaptic('selection');
}

function initStage() {
  $('#stage').addEventListener('pointerdown', (e) => {
    if (e.target.closest('.lf-overlay')) return;
    e.preventDefault();
    const rect = $('#building').getBoundingClientRect();
    tapFloor(floorAt(layout(view.w, view.h), e.clientY - rect.top));
  });
}

function onKey(e) {
  if (document.body.dataset.screen !== 'game' || !session || document.querySelector('dialog[open]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toUpperCase();
  const floor = k === 'G' ? 0 : /^[0-9]$/.test(k) ? Number(k) : -1;
  if (floor >= 0 && floor <= TOP) {
    e.preventDefault();
    tapFloor(floor);
  } else if (k === 'P' || k === 'ESCAPE') {
    e.preventDefault();
    if (session.phase === 'running') pause();
    else if (session.phase === 'paused') resume();
  }
}

// ---------- result ----------

const REASON = {
  time: 'Pukul 8:00, kelas bermula!',
  lives: 'Lima orang dah naik tangga. Kesabaran habis!',
  quit: 'Anda berhenti sebelum tamat.',
  closed: 'Permainan ditutup sebelum tamat. Cubaan hari ini dikira dengan markah setakat itu.',
};

function renderResult() {
  const r = lastResult;
  show('result');
  const good = r.reason === 'time';
  $('#res-badge').textContent = good ? (r.angry === 0 ? '🏆' : '🛗') : r.reason === 'lives' ? '😤' : '🛗';
  $('#res-title').textContent = r.daily ? (good ? 'Sempat ke Kelas!' : 'Cabaran Harian') : r.reason === 'lives' ? 'Kesabaran Habis!' : 'Tamat!';
  $('#res-mode').textContent = `${r.daily ? 'Cabaran Harian' : 'Main Bebas'} · ${REASON[r.reason] ?? ''}`;
  $('#res-delivered').textContent = fmt(r.delivered);
  $('#res-angry').textContent = fmt(r.angry);
  $('#res-score').textContent = fmt(r.points);
  const extra = [];
  if (r.best) extra.push('Rekod peribadi baharu! ✨');
  if (!r.daily) extra.push(`Bertahan hingga ${r.clock} (${formatTime(r.seconds)})`);
  else if (good && r.angry === 0) extra.push('Tiada siapa naik tangga. Hebat!');
  $('#res-extra').textContent = extra.join(' · ');
  $('#res-again').textContent = r.daily ? 'Main Bebas' : 'Main Lagi';
  renderSubmit();
}

function renderSubmit() {
  if (document.body.dataset.screen !== 'result' || !lastResult) return;
  const r = lastResult;
  const box = $('#res-submit');
  box.replaceChildren();
  box.className = 'res-submit';
  const msg = (text, cls) => {
    box.append(h('span', null, text));
    if (cls) box.classList.add(cls);
  };
  switch (r.submit.status) {
    case 'saved':
      return msg('Cubaan hari ini sudah direkodkan. Cabaran baharu esok!');
    case 'skipped':
      return msg('Hantar sekurang-kurangnya seorang untuk direkodkan.');
    case 'offline':
      return msg('Papan markah belum dikonfigurasi.');
    case 'pending':
    case 'sending':
      return msg('Menghantar markah…', 'busy');
    case 'done':
      return msg('Markah direkodkan.', 'ok');
    case 'error': {
      msg(`Gagal menghantar: ${r.submit.msg}`, 'err');
      const retry = h('button', 'btn btn-link', 'Cuba semula');
      retry.type = 'button';
      retry.addEventListener('click', () => submitResult(r));
      box.append(retry);
    }
  }
}

async function submitResult(r) {
  const profile = loadProfile();
  if (!lb.boardsConfigured() || !profile) {
    r.submit = { status: 'offline' };
    return renderSubmit();
  }
  r.submit = { status: 'sending' };
  renderSubmit();
  try {
    // Cabaran Harian goes with the daily mark and its own day, so the database takes only one a
    // player a day (game contract: arked_record's p_daily).
    await lb.recordRound({ game: GAME_ID, profile, points: r.points, seconds: r.seconds, daily: Boolean(r.daily), date: (r.daily && r.date) || todayKL() });
    r.submit = { status: 'done' };
  } catch (err) {
    r.submit = { status: 'error', msg: err.message };
  }
  renderSubmit();
}

async function shareResult() {
  const r = lastResult;
  const head = r.daily ? `${TITLE} · Cabaran Harian ${r.date ?? ''}`.trim() : `${TITLE} · Main Bebas`;
  const text = `${head}\n🛗 ${fmt(r.delivered)} orang dihantar · 😤 ${fmt(r.angry)} naik tangga\n${fmt(r.points)} mata`;
  const url = shareUrl();
  const viaApp = await appsWargaShare({ text, url, title: TITLE });
  if (viaApp) return;
  try {
    if (navigator.share) return await navigator.share({ text, url, title: TITLE });
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('Disalin ke papan klip');
  } catch {
    toast('Tidak dapat berkongsi');
  }
}

// ---------- leaderboard ----------

function openBoard() {
  show('board');
  board.open(); // shared/board.js: always opens on Hari Ini
}

// ---------- wiring ----------

function init() {
  initFromArked();
  initAppsWarga();
  initProfile();
  settleClosedDaily();

  $('#btn-help').addEventListener('click', () => $('#dlg-help').showModal());
  $('#help-close').addEventListener('click', () => $('#dlg-help').close());
  $('#btn-close-app').addEventListener('click', closeMiniApp);
  $('#btn-hub').addEventListener('click', backToArked);
  $('#btn-version').addEventListener('click', () => {
    $('#btn-version').disabled = true;
    toast('Memuat semula…');
    hardReload();
  });
  $('#set-sound').addEventListener('click', () => {
    storeSet(K.settings, { ...settings(), sound: !settings().sound });
    renderSound();
    appsWargaHaptic('selection');
    unlockSound();
    playSound('ding');
  });
  $('#btn-daily').addEventListener('click', () => go('harian'));
  $('#btn-free').addEventListener('click', () => go('bebas'));
  $('#btn-board').addEventListener('click', () => go('papan'));

  $('#btn-quit').addEventListener('click', quitRound);
  $('#btn-pause').addEventListener('click', () => (session?.phase === 'running' ? pause() : resume()));
  $('#leave-stay').addEventListener('click', () => $('#dlg-leave').close());
  $('#leave-go').addEventListener('click', () => {
    $('#dlg-leave').close();
    if (!session) return;
    session.leaving = true;
    go('');
  });
  initStage();
  document.addEventListener('keydown', onKey);

  $('#res-again').addEventListener('click', () => go('bebas', true));
  $('#res-share').addEventListener('click', shareResult);
  $('#res-board').addEventListener('click', () => go('papan'));
  $('#res-home').addEventListener('click', () => go(''));
  $('#btn-board-back').addEventListener('click', () => go(''));

  // Pause when the player looks away: the page is hidden, or AppsWarga goes to the background.
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  window.addEventListener('appswargaDeactivated', pause);
  window.addEventListener('blur', pause);
  window.addEventListener('pagehide', saveDailyProgress);
  new ResizeObserver(() => {
    if (document.body.dataset.screen === 'game' && session) {
      fitCanvas();
      draw(0);
    }
  }).observe($('#stage'));

  if (new URLSearchParams(location.search).has('debug')) {
    window.__lf = { get session() { return session; }, tap: tapFloor, FLOORS, CAPACITY, load };
  }

  window.addEventListener('hashchange', route);
  route();
  requestAnimationFrame(() => notifyAppReady());
}

init();
