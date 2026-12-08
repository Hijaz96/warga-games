// Gerai Siswa: screens, the game loop, the taps, the daily challenge, results and the board.
// The rules are in rules.js (pure, unit-tested) and the stall on the page in stall.js; this file
// drives them.
import {
  createGame, step, add, bin, serve, nextLevel, end, levelOf, timeLeft, countdownText, maxLives, menuAt,
  DT, LEVELS, LEVEL_TIME, BATCH, STATIONS, SLOTS, ITEMS, PATIENCE, DAILY_LIVES,
} from './rules.js';
import { buildStall, resetStall, renderStall, floatAt, bump, KEYS } from './stall.js';
import { itemSvg, customerSvg } from './art.js';
import { icon } from '../../shared/icons.js';
import { usesDailyTry, dailyUnderWay, recordsOnLeave, passesBest, teachHint, TEACH_UNTIL } from './round.js';
import { setMuted, unlockSound, play as playSound, setStreak } from './sound.js';
import { hashString, randomSeed, todayKL } from '../../shared/rng.js';
import { initAppsWarga, appsWargaHaptic, appsWargaShare, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked, shareUrl } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';
import { initTouchButtons } from '../../shared/touch-buttons.js';

const GAME_ID = 'gerai';
const TITLE = 'Gerai Siswa';
const PROGRESS_KEY = gameKey(GAME_ID);
const board = createBoard({ game: GAME_ID }); // Papan Markah (shared/board.js)
const SCREENS = ['home', 'game', 'result', 'board'];
const K = { stats: 'gerai.stats', settings: 'gerai.settings', daily: 'gerai.daily', taught: 'gerai.taught' };
const $ = (sel) => document.querySelector(sel);

const THANKS = ['Sedap!', 'Terima kasih!', 'Laju!', 'Mantap!', 'Kenyang!'];
const HUFF = ['Lambatnya!', 'Tak jadilah!', 'Lewat kelas!', 'Beli lain!'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }

const dailySeed = (date) => hashString(`gerai:${date}`);
const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };
const settings = () => ({ sound: true, ...storeGet(K.settings, {}) });
const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });

/** session: { g, daily, date, phase: 'ready'|'running'|'paused'|'between'|'over', acc, lastTs, leaving, teach, best, seen } */
let session = null;
let lastResult = null;
let rafId = 0;
let toastTimer = 0;
let saveTimer = 0;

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
  // The phone's Back during a started Cabaran Harian: stay, and ask first (one try a day).
  // Still on its card, nothing is used yet: just go.
  if (session && dailyUnderWay(session) && !session.leaving) {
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
    $('#daily-status').textContent = `Selesai: ${fmt(d.result.points)} mata, ${fmt(d.result.served)} pelanggan dilayan di Level ${d.result.level}. Cabaran baharu esok!`;
    $('#btn-daily').textContent = 'Keputusan';
  } else {
    $('#daily-status').textContent = `Satu level rawak, ${LEVEL_TIME} saat, ${DAILY_LIVES} nyawa. Sama untuk semua pemain, satu cubaan sehari.`;
    $('#btn-daily').textContent = 'Main';
  }
}

/** Tells Arked Warga what was played (arked.game.gerai): when, and today's Cabaran Harian. */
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
  // Only the card so far: today's try is used once the stall opens (resume), not here.
  const date = todayKL();
  startRound({ daily: true, date, seed: dailySeed(date) });
}

function startFree() {
  recordProgress();
  startRound({ daily: false, date: null, seed: randomSeed() });
}

function startRound({ daily, date, seed }) {
  stopLoop();
  session = {
    g: createGame({ seed, daily }), daily, date, phase: 'ready', acc: 0, lastTs: 0, leaving: false,
    // First round on this phone: the next thing to tap glows until a few orders are served.
    teach: !storeGet(K.taught, false),
    // For the cheers: the best so far, and what was last seen.
    best: stats().best, seen: { served: 0, score: 0 },
  };
  show('game');
  $('#game-title').textContent = daily ? 'Cabaran Harian' : 'Main Bebas';
  $('#tip').classList.remove('off');
  resetStall();
  render();
  const card = h('div');
  card.append(
    h('p', 'gr-level', daily ? `Cabaran Harian · Level ${session.g.level + 1}` : 'Main Bebas · Level 1'),
    h('h2', null, 'Waktu rehat!'),
    h('p', null, daily
      ? `Pelanggan tak putus-putus selama ${LEVEL_TIME} saat, dan anda ada ${DAILY_LIVES} nyawa sahaja. Satu cubaan, dan ia bermula bila gerai dibuka.`
      : `${LEVELS.length} level, ${LEVEL_TIME} saat setiap satu. Layan seramai mungkin!`),
    daily ? dailyBrief(session.g.level) : levelBrief(0),
  );
  const btn = h('button', 'btn btn-gold', 'Buka gerai');
  btn.type = 'button';
  btn.addEventListener('click', resume);
  card.append(btn);
  overlay(card);
  btn.focus();
}

/**
 * A level's card: its goal ("Layan sekurang-kurangnya 7 daripada 12 pelanggan dalam 30 saat"),
 * then what's new: the menu, bigger orders, orang baran (or scammers).
 */
function levelBrief(level) {
  const L = LEVELS[level];
  const prev = LEVELS[level - 1];
  const box = h('div', 'gr-brief');
  const goal = h('p', 'gr-goal');
  goal.append(h('b', 'gr-goal-level', `Level ${level + 1}`), `${L.count} pelanggan dalam ${LEVEL_TIME} saat. Layan sekurang-kurangnya `, h('b', null, String(L.target)), '!');
  box.append(goal);
  if (L.adds.length) {
    const menu = h('div', 'gr-menu');
    for (const k of L.adds) {
      const item = h('span', 'gr-menu-item');
      item.innerHTML = itemSvg(k);
      item.append(h('span', null, ITEMS[k].name));
      menu.append(item);
    }
    box.append(h('p', 'gr-menu-label', level === 0 ? 'Menu' : 'Menu baharu!'), menu);
  }
  const most = Math.max(...L.sizes);
  const least = Math.min(...L.sizes);
  if (prev && (most !== Math.max(...prev.sizes) || least !== Math.min(...prev.sizes))) {
    box.append(h('p', 'gr-menu-note', `Pesanan ${least === most ? most : `${least}–${most}`} item.`));
  }
  // Trouble coming: who they are and what to do, with their picture.
  const warn = (trait, title, text, kind, look) => {
    const row = h('div', `gr-warn gr-warn-${trait}`);
    const pic = h('span', 'gr-warn-pic');
    pic.innerHTML = customerSvg(kind, look, 'ok', trait);
    const words = h('span');
    words.append(h('b', null, title), h('span', null, text));
    row.append(pic, words);
    box.append(row);
  };
  if (L.scam) warn('scam', `Awas! ${L.scam} scammer`, 'Bercermin mata hitam. Kalau dilayan, dia lari tanpa bayar. Biarkan saja!', 'pelajar', 2);
  if (L.baran) warn('baran', `${L.baran} orang baran`, `Hanya sabar ${PATIENCE.baran} saat. Layan dia dulu!`, 'pakguard', 0);
  return box;
}

/**
 * Cabaran Harian's card: no target, just serve as many as possible; the whole menu of the day's
 * level, how big the orders are, and whether orang baran come.
 */
function dailyBrief(level) {
  const L = LEVELS[level];
  const box = h('div', 'gr-brief');
  const goal = h('p', 'gr-goal');
  goal.append(h('b', 'gr-goal-level', `Level ${level + 1}`), `${LEVEL_TIME} saat. Lagi ramai dilayan, `, h('b', null, 'lagi tinggi markah'), '!');
  box.append(goal);
  const menu = h('div', 'gr-menu');
  for (const k of menuAt(level)) {
    const item = h('span', 'gr-menu-item');
    item.innerHTML = itemSvg(k);
    item.append(h('span', null, ITEMS[k].name));
    menu.append(item);
  }
  const most = Math.max(...L.sizes);
  const least = Math.min(...L.sizes);
  box.append(h('p', 'gr-menu-label', 'Menu'), menu, h('p', 'gr-menu-note', `Pesanan ${least === most ? most : `${least}–${most}`} item. Salah bagi pesanan, hilang satu nyawa!`));
  const warn = (trait, title, text, kind, look) => {
    const row = h('div', `gr-warn gr-warn-${trait}`);
    const pic = h('span', 'gr-warn-pic');
    pic.innerHTML = customerSvg(kind, look, 'ok', trait);
    const words = h('span');
    words.append(h('b', null, title), h('span', null, text));
    row.append(pic, words);
    box.append(row);
  };
  if (L.baran) warn('baran', 'Awas orang baran', `Hanya sabar ${PATIENCE.baran} saat. Layan dia dulu!`, 'pakguard', 0);
  if (L.scam) warn('scam', 'Awas scammer', 'Bercermin mata hitam. Kalau dilayan, dia lari tanpa bayar. Biarkan saja!', 'pelajar', 2);
  return box;
}

/** A level cleared: how it went, then the next level's card (the clock waits for the button). */
function levelCleared(s) {
  const g = s.g;
  s.phase = 'between';
  saveDailyProgress();
  playSound('cheer');
  appsWargaHaptic('notification', 'success');
  const card = h('div');
  card.append(
    h('p', 'gr-level', `Level ${g.level + 1} lulus!`),
    h('h2', null, pick(['Hebat!', 'Mantap!', 'Laju!', 'Syabas!'])),
    h('p', 'gr-bonus', g.bonus ? `${g.levelServed} dilayan · bonus masa +${fmt(g.bonus)}` : `${g.levelServed} pelanggan dilayan`),
    levelBrief(g.level + 1),
  );
  const btn = h('button', 'btn btn-gold', `Mula Level ${g.level + 2}`);
  btn.type = 'button';
  btn.addEventListener('click', resume);
  card.append(btn);
  // A moment for the last +points to show before the card covers the stall.
  setTimeout(() => {
    if (session !== s || s.phase !== 'between') return;
    overlay(card);
    btn.focus();
  }, 600);
}

/** Cabaran Harian: the score so far is kept on the phone, so a try cut off by closing the app still counts. */
function saveDailyProgress() {
  const s = session;
  if (!s?.daily || s.g.over || s.phase === 'ready') return;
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
  if (!s || !['ready', 'paused', 'between'].includes(s.phase)) return;
  unlockSound();
  const from = s.phase;
  if (from === 'between') {
    nextLevel(s.g);
    resetStall();
  }
  if (from !== 'paused') playSound('go');
  s.phase = 'running';
  // Cabaran Harian: opening the stall uses today's one try.
  if (usesDailyTry(s, from)) {
    recordProgress({ date: s.date, status: 'playing' });
    saveDailyProgress();
  }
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
  card.append(h('h2', 'gr-pause-title', 'Rehat'));
  const btn = h('button', 'btn btn-gold', 'Sambung');
  btn.type = 'button';
  btn.addEventListener('click', resume);
  const endBtn = h('button', 'btn btn-ghost', 'Tamatkan & rekod markah');
  endBtn.type = 'button';
  endBtn.addEventListener('click', () => finish('quit'));
  const row = h('div', 'gr-dialog-actions');
  row.append(btn, endBtn);
  card.append(row);
  overlay(card);
}

function overlay(card) {
  $('#overlay').hidden = !card;
  // A card on top: only its buttons count, and the orders stay hidden while paused.
  for (const sel of ['.gr-stall', '.gr-kitchen']) $(sel).inert = Boolean(card);
  $('#screen-game').classList.toggle('covered', Boolean(card) && session?.phase === 'paused');
  $('#overlay-card').replaceChildren(...(card ? [card] : []));
}

function stopLoop() {
  cancelAnimationFrame(rafId);
  clearInterval(saveTimer);
}

/**
 * Leaving the game screen: a started Cabaran Harian counts as played (one only opened to its
 * card doesn't); Main Bebas is recorded if it has points.
 */
function leaveRound() {
  const s = session;
  if (!s) return;
  if (!s.finished && recordsOnLeave(s)) finish(s.g.over ? s.g.reason : 'quit', { navigate: false });
  stopLoop();
  session = null;
}

/** ‹ during a round: a started Cabaran Harian asks first. */
function quitRound() {
  if (session && dailyUnderWay(session)) {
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
    cheer(s);
  }
  render();
  if (session === s && s.phase === 'running') rafId = requestAnimationFrame(loop);
}

/**
 * The round's little celebrations: passing the best score on this phone, and the end of a
 * first-timer's hints.
 */
function cheer(s) {
  const g = s.g;
  const { served, score } = s.seen;
  if (g.served === served && g.score === score) return;
  s.seen = { served: g.served, score: g.score };
  if (!s.daily && passesBest(s.best, score, g.score)) {
    toast('Rekod baharu!');
    appsWargaHaptic('notification', 'success');
  }
  if (s.teach && g.served >= TEACH_UNTIL) {
    s.teach = false;
    storeSet(K.taught, true);
  }
}

function onEvent(e) {
  const s = session;
  switch (e.type) {
    case 'seat':
      playSound('arrive');
      break;
    case 'ready': {
      playSound('ready');
      const st = $(`#stations [data-key="${e.item}"]`);
      if (st) bump(st, 'pop');
      break;
    }
    case 'angry':
      floatAt(e.slot, 'Lambat!!', 'bad');
      playSound('angry');
      appsWargaHaptic('notification', 'error');
      bump($('#lives'), 'shake');
      break;
    case 'wander':
      // Tired of waiting (or a scammer left alone): they walk off, no harm done.
      floatAt(e.slot, e.customer.trait === 'scam' ? 'Tak jadi…' : pick(HUFF), 'say');
      break;
    case 'clear':
      // The level's time is up with its target met (or everyone is done): on to the next. After
      // the last level an 'over' (win) follows instead.
      if (!s.g.over) levelCleared(s);
      break;
    case 'over':
      gameOver(s, e.reason);
      break;
  }
}

/** The game has ended (time, lives, or level 5 won): let the last moment show, then the result. */
function gameOver(s, reason) {
  s.phase = 'over';
  if (reason === 'win' || reason === 'done') {
    playSound('bell');
    toast(reason === 'win' ? 'Semua 10 level selesai!' : `Masa tamat! ${fmt(s.g.served)} pelanggan dilayan.`);
  } else {
    playSound('over');
    toast(reason === 'time' ? 'Masa habis!' : 'Nyawa dah habis…');
  }
  appsWargaHaptic('notification', reason === 'win' || reason === 'done' ? 'success' : 'warning');
  overlay(null);
  setTimeout(() => session === s && finish(reason), 1400);
}

/** What the result screen and the board need from a round. */
function resultOf(s, reason) {
  const g = s.g;
  return {
    daily: s.daily,
    date: s.date,
    points: g.score,
    served: g.served,
    angry: g.angry,
    level: g.level + 1,
    cleared: g.cleared,
    seconds: Math.max(1, Math.ceil(g.t)),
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
    // Cabaran Harian is won by lasting the whole time with a life left.
    recordProgress({ date: result.date, status: 'done', won: result.reason === 'done', score: result.points });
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

function render() {
  const s = session;
  if (!s) return;
  const g = s.g;
  const hint = s.teach && s.phase === 'running' ? teachHint(g) : null;
  renderStall(g, hint);
  $('#game-sub').textContent = `${fmt(g.score)} mata`;
  $('#level').textContent = `Level ${g.level + 1}`;
  // Main Bebas: the level is the title (not again beside the count); Cabaran Harian keeps its name.
  if (!g.daily) $('#game-title').textContent = `Level ${g.level + 1}`;
  $('#level').hidden = !g.daily;
  // Cabaran Harian has no target: just how many so far.
  $('#served').textContent = g.daily ? String(g.levelServed) : `${Math.min(g.levelServed, levelOf(g).target)}/${levelOf(g).target}`;
  const left = timeLeft(g);
  $('#clock').textContent = countdownText(left);
  $('#clock-wrap').classList.toggle('soon', left <= 5 && g.stage === 'play' && !g.over);
  const lives = $('#lives');
  const most = maxLives(g);
  if (lives.dataset.n !== `${g.lives}/${most}`) {
    lives.dataset.n = `${g.lives}/${most}`;
    if (lives.children.length !== most) lives.replaceChildren(...Array.from({ length: most }, () => icon('heart')));
    [...lives.children].forEach((el, i) => el.classList.toggle('lost', i >= g.lives));
    lives.setAttribute('aria-label', `Nyawa: ${g.lives} daripada ${most}`);
  }
}

// ---------- controls ----------

/** A tap in the stall: starts the round from its card, and only counts while it runs. */
function ready() {
  const s = session;
  if (!s || s.g.over) return null;
  unlockSound();
  if (s.phase === 'ready') resume();
  return s.phase === 'running' ? s : null;
}

function tapStation(item) {
  const s = ready();
  if (!s) return;
  const what = add(s.g, item);
  const el = $(`#stations [data-key="${item}"]`);
  switch (what) {
    case 'add':
      playSound('add');
      appsWargaHaptic('selection');
      break;
    case 'remove':
      playSound('remove');
      appsWargaHaptic('selection');
      break;
    case 'locked': {
      playSound('full');
      bump(el, 'shake');
      const at = LEVELS.findIndex((l) => l.adds.includes(item)) + 1;
      toast(`${ITEMS[item].name} dibuka di Level ${at}.`);
      break;
    }
    case 'batch':
      playSound(item === 'ayam' ? 'fry' : 'pour', BATCH[item].seconds);
      appsWargaHaptic('impact', 'light');
      break;
    case 'busy':
      playSound('full');
      bump(el, 'shake');
      break;
  }
  render();
}

function tapSlot(slot) {
  const s = ready();
  if (!s) return;
  const r = serve(s.g, slot);
  const el = $('#counter').children[slot];
  if (r.result === 'serve') {
    floatAt(slot, `+${r.points}`, 'good');
    if (Math.random() < 0.3) floatAt(slot, pick(THANKS), 'say');
    setStreak(s.g.levelServed - 1);
    playSound('serve');
    appsWargaHaptic('notification', 'success');
    bump($('.gr-count'), 'pop');
    $('#tip').classList.add('off');
  } else if (r.result === 'scam') {
    floatAt(slot, 'Lari! Tak bayar!', 'bad');
    bump(el, 'shake');
    playSound('wrong');
    appsWargaHaptic('notification', 'error');
    toast('Scammer! Jangan layan pelanggan bercermin mata hitam.');
  } else if (r.result === 'wrong') {
    floatAt(slot, 'Bukan ini!', 'bad');
    bump(el, 'shake');
    bump($('#lives'), 'shake');
    playSound('wrong');
    appsWargaHaptic('notification', 'error');
    if (s.g.over) gameOver(s, s.g.reason);
  } else if (s.g.counter[slot]) {
    toast('Ketik menu dahulu');
  }
  render();
}

function tapBin() {
  const s = ready();
  if (!s) return;
  if (bin(s.g) === 'bin') {
    playSound('bin');
    appsWargaHaptic('impact', 'medium');
  }
  render();
}

const STATION_BY_KEY = Object.fromEntries(Object.entries(KEYS).map(([k, key]) => [key, k]));

function onKey(e) {
  if (document.body.dataset.screen !== 'game' || !session || document.querySelector('dialog[open]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toUpperCase();
  if (STATION_BY_KEY[k]) {
    e.preventDefault();
    tapStation(STATION_BY_KEY[k]);
  } else if (/^[1-9]$/.test(k) && Number(k) <= SLOTS) {
    e.preventDefault();
    tapSlot(Number(k) - 1);
  } else if (k === 'B' || k === 'BACKSPACE' || k === 'DELETE') {
    e.preventDefault();
    tapBin();
  } else if (k === 'P' || k === 'ESCAPE') {
    e.preventDefault();
    if (session.phase === 'running') pause();
    else if (session.phase === 'paused') resume();
  }
}

// ---------- result ----------

const REASON = {
  win: 'Semua 10 level selesai!',
  time: 'Masa habis sebelum sasaran level.',
  done: 'Masa tamat. Lagi ramai dilayan, lagi tinggi markah!',
  lives: 'Nyawa dah habis. Gerai tutup!',
  quit: 'Anda berhenti sebelum tamat.',
  closed: 'Permainan ditutup sebelum tamat. Cubaan hari ini dikira dengan markah setakat itu.',
};

function renderResult() {
  const r = lastResult;
  show('result');
  const good = r.reason === 'win';
  // Drawn, not emoji: a trophy for all five levels, a red face when the customers all walked
  // off, else the stall's own picture.
  const perfect = good && r.angry === 0;
  const badge = good ? icon('trophy') : r.reason === 'lives' ? icon('angry') : h('img', 'res-stall');
  if (badge.tagName === 'IMG') Object.assign(badge, { src: 'icon.svg', alt: '', width: 64, height: 64 });
  $('#res-badge').replaceChildren(badge);
  $('#res-title').textContent = good ? 'Juara Gerai!' : r.reason === 'lives' ? 'Gerai Tutup!' : r.reason === 'done' ? 'Masa Tamat!' : `Tamat di Level ${r.level}`;
  $('#res-mode').textContent = `${r.daily ? 'Cabaran Harian' : 'Main Bebas'} · ${REASON[r.reason] ?? ''}`;
  // Cabaran Harian plays one level: which one it was.
  $('#res-level').textContent = r.daily ? String(r.level) : `${r.cleared}/${LEVELS.length}`;
  $('#res-served').textContent = fmt(r.served);
  $('#res-score').textContent = fmt(r.points);
  const extra = [];
  if (r.best) extra.push(h('span', 'res-best', 'Rekod peribadi baharu!'));
  const lines = [];
  if (perfect) lines.push('Tiada siapa beredar. Hebat!');
  else if (r.angry) lines.push(`${fmt(r.angry)} pelanggan beredar`);
  lines.push(`Masa bermain ${formatTime(r.seconds)}`);
  if (lines.length) extra.push(h('span', null, lines.join(' · ')));
  $('#res-extra').replaceChildren(...extra);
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
      return msg('Layan sekurang-kurangnya seorang pelanggan untuk direkodkan.');
    case 'offline':
      return msg('Papan markah belum dikonfigurasi.');
    case 'pending':
    case 'sending':
      return msg('Menghantar markah…', 'busy');
    case 'done':
      return msg('Markah direkodkan.', 'ok');
    case 'dup':
      return msg('Markah Cabaran Harian anda sudah direkodkan hari ini.', 'ok');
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
    // Already recorded today (another phone, or a lost record on this one): that counts as sent.
    r.submit = err.code === '23505' ? { status: 'dup' } : { status: 'error', msg: err.message };
  }
  renderSubmit();
}

async function shareResult() {
  const r = lastResult;
  const head = r.daily ? `${TITLE} · Cabaran Harian ${r.date ?? ''}`.trim() : `${TITLE} · Main Bebas`;
  const levels = r.daily ? `Level ${r.level}` : r.reason === 'win' ? 'Semua 10 level selesai!' : `Sampai Level ${r.level}`;
  const text = `${head}\n🍛 ${levels} · ${fmt(r.served)} pelanggan dilayan\n${fmt(r.points)} mata`;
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
  // iOS: a tapped station, customer or button answers as the finger lifts, not a beat later.
  initTouchButtons();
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
    playSound('serve');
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
  // The drawn icons in the page (<i data-icon="…">), instead of emoji.
  for (const el of document.querySelectorAll('i[data-icon]')) el.replaceWith(icon(el.dataset.icon));
  buildStall({ onServe: tapSlot, onStation: tapStation, onBin: tapBin });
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
  // A phone turned sideways: gerai.css covers the game with "Pusing telefon", so stop the clock.
  const sideways = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');
  sideways.addEventListener('change', () => sideways.matches && pause());
  window.addEventListener('pagehide', saveDailyProgress);

  if (new URLSearchParams(location.search).has('debug')) {
    window.__gr = { get session() { return session; }, tapStation, tapSlot, tapBin, STATIONS, ITEMS, PATIENCE };
  }

  window.addEventListener('hashchange', route);
  route();
  requestAnimationFrame(() => notifyAppReady());
}

init();
