// Teka Negara: name the country lit up on the globe. Screens, Cabaran Harian and Main Bebas
// (Mudah, Biasa, Sukar, Survival), each country's round (the camera flies in, then widens its
// view as the clock runs), guesses and hints, the result and the board. The rules and points are
// in rules.js, the map maths in geo.js, the globe in globe.js (Three.js, loaded after the home
// screen shows, with the map).
import {
  ROUND_S, ROUNDS, MIN_ANSWER_S, PAS_AFTER_S, LEVELS, DAILY_LEVEL, HINTS, dailyCountries, gameCountries, nextSurvival,
  choicesFor, findCountry, suggestions, capitalHint, hintLabel, hintsFor, firstLetter, roundPoints, streakFactor,
} from './rules.js';
import { countryById, flag } from './countries.js';
import { decodeTopology, shapeInfo, withBoxes, distanceKm, bearing, compass, DIRECTIONS, ARROWS } from './geo.js';
import { setMuted, unlockSound, play as playSound } from './sound.js';
import { initAppsWarga, appsWargaHaptic, appsWargaShare, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initTouchButtons } from '../../shared/touch-buttons.js';
import { initKeyboard } from '../../shared/keyboard.js';
import { initFromArked, backToArked, shareUrl } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import { todayKL, randomSeed, mulberry32 } from '../../shared/rng.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';

const GAME_ID = 'teka-negara';
const TITLE = 'Teka Negara';
const board = createBoard({ game: GAME_ID });
const PROGRESS_KEY = gameKey(GAME_ID);
const SCREENS = ['home', 'game', 'result', 'board'];
const K = {
  stats: 'teka-negara.stats', settings: 'teka-negara.settings', daily: 'teka-negara.daily', seenHelp: 'teka-negara.seenHelp',
  recent: 'teka-negara.recent', // the countries Main Bebas asked last, kept out of the next games
};
const RECENT = 30;
const FLIGHT_MS = 1200;
const NEAR_KM = 1500; // a wrong guess this close shows in amber, further in red
const ZOOM_OUT = 0.55; // Zoom Keluar: this much higher (globe radii) for the rest of the country
const $ = (sel) => document.querySelector(sel);
const number = (n) => Math.round(n).toLocaleString('ms-MY');
const signed = (n) => (n > 0 ? `+${number(n)}` : n < 0 ? `−${number(-n)}` : '0');
const englishName = (() => {
  let names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* old browser */ }
  return (c) => { try { return (c.iso && names?.of(c.iso)) || c.id; } catch { return c.id; } };
})();
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const flagHtml = (id) => { const f = flag(id); return f ? `<span class="tn-flag" aria-hidden="true">${f}</span>` : ''; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

const settings = () => {
  const s = { sound: true, photo: false, borders: false, level: 'biasa', ...storeGet(K.settings, {}) };
  if (!LEVELS[s.level]) s.level = 'biasa';
  return s;
};
const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });
const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };

// ---------- the world: the map and the globe, loaded after the home screen shows ----------

let world = null; // { shapes, places: Map id → { lat, lng, span } }
let globe = null;
let worldPromise = null;

// The map and the Earth photo are kept in the browser's Cache Storage after the first load, so a
// later game starts without fetching them again (the Versi button's reload clears it). Bump
// CACHE when data/countries-50m.json changes.
const CACHE = 'teka-negara-1';
async function cachedFetch(url) {
  let cache = null;
  try { cache = window.caches ? await caches.open(CACHE) : null; } catch { cache = null; }
  const hit = cache ? await cache.match(url).catch(() => null) : null;
  if (hit) return hit;
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`${res.status}`);
  if (cache) cache.put(url, res.clone()).catch(() => {});
  return res;
}

function loadWorld() {
  worldPromise ??= Promise.all([
    import('./globe.js'),
    cachedFetch(new URL('../data/countries-50m.json', import.meta.url).href).then((r) => r.json()),
  ]).then(([mod, topo]) => {
    const shapes = withBoxes(decodeTopology(topo));
    const places = new Map(shapes.map((s) => [s.id, shapeInfo(s)]));
    world = { shapes, places, createGlobe: mod.createGlobe, COLOURS: mod.COLOURS };
    return world;
  });
  worldPromise.catch(() => { worldPromise = null; });
  return worldPromise;
}

// The Earth photo (NASA Blue Marble, public domain) for Imej Bumi sebenar: 1.5 MB, from
// jsDelivr's copy in three-globe, fetched only when picked (with CORS), then cached.
const EARTH_IMAGE = 'https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/earth-blue-marble.jpg';
// The Bendera hint's flag, as a picture (emoji flags show as two letters on Windows).
const flagImage = (iso) => `https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/${iso.toLowerCase()}.svg`;
let earthPromise = null;

/** An image from a blob: an ImageBitmap where the browser has them, else an <img>. */
function blobImage(blob) {
  if (window.createImageBitmap) return createImageBitmap(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('imej'));
    img.src = URL.createObjectURL(blob);
  });
}

function loadEarth() {
  earthPromise ??= Promise.race([
    cachedFetch(EARTH_IMAGE).then((r) => r.blob()).then(blobImage),
    new Promise((_, reject) => { setTimeout(() => reject(new Error('timeout')), 30000); }),
  ]);
  earthPromise.catch(() => { earthPromise = null; });
  return earthPromise;
}

/** The globe drawn flat or over the photo, as picked; the photo once it's in. */
function applyEarth() {
  if (!globe) return;
  if (!settings().photo) { globe.setImage(null); return; }
  loadEarth().then((img) => { if (settings().photo) globe?.setImage(img); })
    .catch(() => toast('Imej Bumi tidak dapat dimuatkan. Peta lukisan digunakan.'));
}

/** Sets up the globe the first time a game opens: the altitude shown, the view framed. */
function makeGlobe() {
  globe = world.createGlobe($('#globe'), world.shapes);
  const alt = $('#altitude');
  let shown = -1;
  globe.onView = (v) => {
    const km = Math.round((v.alt * 6371) / 10) * 10;
    if (km !== shown) { shown = km; alt.textContent = `${number(km)} km`; }
  };
  const ro = new ResizeObserver(() => fitGlobe());
  for (const el of [$('#screen-game'), $('.tn-bar'), $('#panel')]) ro.observe(el);
}

/**
 * The globe fills the screen under the bar and the panel: tells it (and the overlays) how much
 * they cover, so the country sits in the middle of the part left open.
 */
function fitGlobe(now = false) {
  if (!globe || document.body.dataset.screen !== 'game') return;
  const screen = $('#screen-game').getBoundingClientRect();
  const top = Math.round($('.tn-bar').getBoundingClientRect().bottom - screen.top);
  const panel = $('#panel');
  const bottom = panel.hidden ? 0 : Math.round(screen.bottom - panel.getBoundingClientRect().top);
  $('#screen-game').style.setProperty('--tn-top', `${top}px`);
  $('#screen-game').style.setProperty('--tn-bottom', `${bottom}px`);
  globe.setInsets(top, bottom, now);
}

// ---------- routing (as in the other games: no game entry is left under home) ----------

/**
 * session: { daily, date, level, ids (fixed games), rng (Survival), asked, results, score,
 * streak, bestStreak, startedAt, phase: 'loading' | 'play' | 'reveal' | 'over', round, leaving }.
 */
let session = null;
let lastResult = null;

function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
  if (name !== 'game') globe?.stop();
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

/** A game under way: leaving ends it (and records it), so ask first. */
const underWay = () => Boolean(session && !session.leaving && session.phase !== 'over' && (session.daily || session.results.length || session.phase === 'play'));

function route() {
  const name = location.hash.replace(/^#\/?/, '');
  if (name === 'harian' || name === 'bebas') {
    if (session) return show('game');
    return withProfile(name === 'harian' ? startDaily : startFree, { onCancel: () => go('') });
  }
  if (underWay()) {
    history.pushState({ up: true }, '', session.daily ? '#/harian' : '#/bebas');
    return askLeave();
  }
  dropGame();
  if (name === 'tamat' && lastResult) return renderResult();
  if (name === 'papan') return openBoard();
  renderHome();
}

// ---------- home ----------

function renderSettings() {
  const s = settings();
  setMuted(!s.sound);
  $('#set-sound').setAttribute('aria-checked', String(s.sound));
  $('#set-sound-hint').textContent = s.sound ? 'Kesan bunyi' : 'Senyap';
  $('#set-borders').setAttribute('aria-checked', String(s.borders));
  $('#set-borders-hint').textContent = s.borders ? 'Sentiasa dipaparkan' : 'Tersembunyi hingga jawapan';
  $('#set-photo').setAttribute('aria-checked', String(s.photo));
  $('#set-photo-hint').textContent = s.photo ? 'Imej satelit NASA' : 'Peta lukisan';
  for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', String(b.dataset.level === s.level));
  $('#level-desc').textContent = LEVELS[s.level].desc;
}

function renderHome() {
  show('home');
  renderSettings();
  const t = stats();
  $('#st-played').textContent = number(t.played);
  $('#st-best').textContent = number(t.best);
  $('#daily-date').textContent = new Intl.DateTimeFormat('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
  const d = todaysDaily();
  const done = d?.status === 'done';
  $('#daily-status').textContent = done
    ? `Selesai: ${d.result.correct}/${ROUNDS} negara, ${number(d.result.points)} mata. Cabaran baharu esok!`
    : `${ROUNDS} negara sama untuk semua pemain. Satu cubaan sehari.`;
  $('#btn-daily').textContent = done ? 'Keputusan' : 'Main';
}

/** Tells Arked Warga what was played (arked.game.teka-negara): when, and today's Cabaran Harian. */
function recordProgress(daily) {
  const prev = readShared(PROGRESS_KEY);
  const keep = prev?.daily?.date === todayKL() ? prev.daily : null;
  writeShared(PROGRESS_KEY, { lastPlayedAt: Date.now(), daily: daily === undefined ? keep : daily });
}

// ---------- a game ----------

function startDaily() {
  const d = todaysDaily();
  if (d?.status === 'done') {
    lastResult = { ...d.result, submit: { status: 'saved' } };
    return go('tamat', { replace: true });
  }
  const date = todayKL();
  openGame({ daily: true, date, level: DAILY_LEVEL, ids: dailyCountries(date) });
}

function startFree() {
  recordProgress();
  const { level } = settings();
  const seed = randomSeed();
  // Today's daily countries are kept out of free play, so it never gives their answers away.
  // So are the last RECENT countries it asked, so games don't keep showing the same ones.
  const avoid = [...dailyCountries(todayKL()), ...storeGet(K.recent, [])];
  if (LEVELS[level].endless) openGame({ daily: false, date: null, level, rng: mulberry32(seed), avoid });
  else openGame({ daily: false, date: null, level, ids: gameCountries(level, seed, avoid) });
}

async function openGame({ daily, date, level, ids = null, rng = null, avoid = [] }) {
  dropGame();
  session = {
    daily, date, level, ids, rng, avoid, asked: [], results: [], score: 0, streak: 0, bestStreak: 0,
    borders: settings().borders, // Sempadan negara, as it was when the game began
    startedAt: 0, phase: 'loading', round: null, leaving: false,
  };
  const s = session;
  show('game');
  $('#game-title').textContent = daily ? 'Cabaran Harian' : TITLE;
  $('#game-sub').textContent = daily ? 'Satu cubaan hari ini' : LEVELS[level].name;
  $('#game-score').textContent = '0';
  $('#panel').hidden = true;
  $('#reveal').hidden = true;
  $('#globe-loading').hidden = false;
  $('#globe-loading').textContent = 'Memuatkan glob…';
  // Cabaran Harian: starting uses today's one try.
  if (daily) {
    recordProgress({ date, status: 'playing' });
    storeSet(K.daily, { date, status: 'playing', result: resultOf(s, 'closed') });
  }
  try {
    await loadWorld();
  } catch {
    if (session !== s) return;
    $('#globe-loading').textContent = 'Peta gagal dimuatkan. Semak sambungan internet dan cuba lagi.';
    return;
  }
  if (session !== s) return;
  // Imej Bumi sebenar: a few seconds for the photo before the first country (else it comes in later).
  if (settings().photo) {
    $('#globe-loading').textContent = 'Memuatkan imej Bumi…';
    await Promise.race([loadEarth().catch(() => null), new Promise((r) => { setTimeout(r, 5000); })]);
    if (session !== s) return;
  }
  if (!globe) makeGlobe();
  applyEarth();
  globe.start();
  $('#globe-loading').hidden = true;
  $('#panel').hidden = false;
  fitGlobe(true);
  s.startedAt = Date.now();
  nextRound();
}

const placeOf = (id) => world.places.get(id);
/** How high the camera starts (to see the whole country) and ends (most of a hemisphere). */
const closeAlt = (place) => Math.max(0.12, Math.min(2.2, place.span * (Math.PI / 180) * 1.15));

function nextRound() {
  const s = session;
  const lv = LEVELS[s.level];
  const named = s.results.filter((r) => r.named).length;
  const id = lv.endless ? nextSurvival(s.rng, s.asked, named, s.avoid) : s.ids[s.asked.length];
  if (!id) return finish('all');
  s.asked.push(id);
  if (!s.daily) storeSet(K.recent, [id, ...storeGet(K.recent, []).filter((x) => x !== id)].slice(0, RECENT));
  const place = placeOf(id);
  const close = closeAlt(place);
  s.round = {
    id, place, t0: performance.now(), wrong: 0, hints: new Set(), hintCost: 0, guesses: [],
    close, far: Math.max(close + 0.9, 2.3), floor: 0, boost: 0, ticked: -1,
    choices: lv.choice ? choicesFor(id, s.rng ?? mulberry32(randomSeed())) : null,
  };
  s.phase = 'play';
  // The view: this country lit up, the sharper patch round it; then the flight.
  globe.clearArcs();
  globe.focus(place);
  paintGlobe();
  globe.flyTo({ lat: place.lat, lng: place.lng, alt: close }, FLIGHT_MS);
  playSound('fly');
  renderRoundUI();
  clearInterval(s.clock);
  s.clock = setInterval(tick, 100);
  tick();
}

/**
 * Countries' colours now: the one asked, wrong guesses (near or far), and at the end right or
 * missed; borders when the player has them on (Sempadan negara), and once answered.
 */
function paintGlobe() {
  const s = session, r = s.round, C = world.COLOURS;
  const guessed = new Map(r.guesses.map((g) => [g.id, g.km <= NEAR_KM ? C.near : C.far]));
  const end = s.phase === 'reveal' ? (r.named ? C.right : C.missed) : C.target;
  globe.setColours((id) => (id === r.id ? end : guessed.get(id) ?? null), s.phase === 'reveal' || s.borders);
}

function renderRoundUI() {
  const s = session, r = s.round, lv = LEVELS[s.level];
  const n = s.asked.length;
  $('#game-title').textContent = lv.endless && !s.daily ? `Negara ${n}` : `Negara ${n}/${ROUNDS}`;
  $('#game-score').textContent = signed(s.score).replace(/^\+/, '');
  // Under the title: the level (or the daily), and the run (Rentetan) of countries named, once there is one.
  const sub = s.daily ? 'Cabaran Harian' : lv.name;
  $('#game-sub').textContent = s.streak ? `${sub} · 🔥 ${s.streak} ×${streakFactor(s.streak).toFixed(1)}` : sub;
  closeHintMenu();
  renderHints();
  renderGuesses();
  $('#reveal').hidden = true;
  $('.tn-hints').hidden = false;
  $('#play-controls').hidden = false;
  r.pasWait = -1;
  // Mudah: four choices and a Pas; else the log of wrong guesses and the typed answer.
  $('#log').hidden = lv.choice;
  $('#answer-type').hidden = lv.choice;
  $('#choice-wrap').hidden = !lv.choice;
  if (lv.choice) {
    $('#answer-choice').innerHTML = r.choices.map((id, k) =>
      `<button type="button" class="tn-choice" data-choice="${esc(id)}"><span class="tn-key" aria-hidden="true">${k + 1}</span>${flagHtml(id)}<span class="tn-choice-name">${esc(countryById.get(id).name)}</span></button>`).join('');
  } else {
    $('#answer').value = '';
    $('#answer').disabled = false;
    renderSuggestions();
    if (matchMedia('(pointer: fine)').matches) $('#answer').focus({ preventScroll: true });
  }
  announce(`Negara ${n}. Negara manakah yang bercahaya?`);
}

const elapsedOf = (r) => (performance.now() - r.t0) / 1000;

function tick() {
  const s = session;
  if (!s || s.phase !== 'play') return;
  const r = s.round;
  const t = elapsedOf(r), left = Math.max(0, ROUND_S - t);
  // As in the sample: green, then amber under 55% of the clock, red under 25%.
  const share = left / ROUND_S;
  $('#timer-text').textContent = `${left.toFixed(1)}s`;
  $('#timer-fill').style.transform = `scaleX(${share})`;
  $('#timer').dataset.state = share < 0.25 ? 'low' : share < 0.55 ? 'mid' : 'ok';
  // Pas only once PAS_AFTER_S has gone (counting down on the button till then).
  const wait = Math.max(0, Math.ceil(PAS_AFTER_S - t));
  if (wait !== r.pasWait) {
    r.pasWait = wait;
    for (const b of [$('#btn-pass'), $('#btn-pass-choice')]) {
      b.disabled = wait > 0;
      b.textContent = wait > 0 ? `Pas ${wait}` : 'Pas';
    }
  }
  const whole = Math.ceil(left);
  if (whole <= 5 && whole > 0 && whole !== r.ticked) { r.ticked = whole; playSound('tick'); }
  // After the flight, the view widens as the clock runs (and never so close that a wrong
  // guess's arc is out of sight).
  // Zoom Keluar lifts it all by ZOOM_OUT.
  if (!globe.flying) {
    const k = Math.min(1, t / ROUND_S) ** 1.35;
    globe.setAltitude(Math.max(r.floor, r.close + (r.far - r.close) * k) + r.boost);
  }
  if (left <= 0) endRound(false, 'time');
}

/** A guess at country `id` (typed or chosen). */
function guess(id) {
  const s = session;
  if (!s || s.phase !== 'play' || !id) return;
  const r = s.round;
  if (elapsedOf(r) < MIN_ANSWER_S) return;
  if (r.guesses.some((g) => g.id === id)) { toast(`${countryById.get(id).name} sudah diteka.`); return; }
  unlockSound();
  if (id === r.id) return endRound(true, 'named');
  const from = placeOf(id), to = r.place;
  const km = from ? distanceKm(from, to) : 0;
  const dir = from ? compass(bearing(from, to)) : 0;
  r.guesses.push({ id, km, dir });
  r.wrong += 1;
  playSound('wrong');
  appsWargaHaptic('notification', 'warning');
  const C = world.COLOURS;
  if (from) {
    globe.addArc(from, to, km <= NEAR_KM ? C.near : C.far);
    r.floor = Math.max(r.floor, Math.min(2.6, (km / 6371) * 1.25));
  }
  paintGlobe();
  renderGuesses();
  const lv = LEVELS[s.level];
  if (r.wrong >= lv.tries) return endRound(false, 'tries');
  announce(`Bukan ${countryById.get(id).name}. ${number(km)} km ke ${DIRECTIONS[dir]}.`);
}

/** The log of wrong guesses: each with its flag, and how far and which way the country is. */
function renderGuesses() {
  const r = session?.round, list = r?.guesses ?? [];
  const left = (LEVELS[session?.level]?.tries ?? 3) - (r?.wrong ?? 0);
  $('#guess-count').textContent = `${list.length} tekaan · ${left} cubaan lagi`;
  $('#log-empty').hidden = list.length > 0;
  $('#log').classList.toggle('empty', !list.length);
  $('#guesses').innerHTML = list.map((g) => `<li class="${g.km <= NEAR_KM ? 'near' : 'far'}">
    <span class="tn-log-name">${flagHtml(g.id)}<span>${esc(countryById.get(g.id).name)}</span></span>
    <span class="tn-log-badge">${number(g.km)} km · ${ARROWS[g.dir]} ${DIRECTIONS[g.dir]}</span></li>`).join('');
}

/** Countries matching what's typed: flag and Malay name, and the English name (or continent). */
function renderSuggestions() {
  const q = $('#answer').value;
  const list = suggestions(q, 6);
  $('#suggest').innerHTML = list.map((id) => {
    const c = countryById.get(id), en = englishName(c);
    const side = en.toLowerCase() === c.name.toLowerCase() ? c.continent : en;
    return `<li><button type="button" data-guess="${esc(id)}"><span class="tn-sg-name">${flagHtml(id)}<span>${esc(c.name)}</span></span><small>${esc(side)}</small></button></li>`;
  }).join('');
  $('#suggest').hidden = !list.length;
}

// ---------- the game's keyboard (a phone: the phone's own is slow to come up) ----------

// Space (a hyphen types as one too: names are read without them) and Padam at the ends of
// the last row, so the keyboard takes three rows.
const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', '_ZXCVBNM<'];
const KB_SPACE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h16v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const KB_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7ZM12 9l6 6M18 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MAX_TYPED = 40;

/** On a touch screen: the game's keyboard under the answer bar, and the box no longer opens the phone's. */
function setUpKeyboard() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const kb = $('#keyboard');
  for (const row of KB_ROWS) {
    const r = document.createElement('div');
    r.className = 'kb-row';
    for (const k of row) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      if (k === '_') {
        Object.assign(b.dataset, { key: ' ' });
        b.classList.add('key-wide');
        b.setAttribute('aria-label', 'Jarak');
        b.innerHTML = KB_SPACE;
      } else if (k === '<') {
        Object.assign(b.dataset, { key: 'back', repeat: '' });
        b.classList.add('key-wide');
        b.setAttribute('aria-label', 'Padam');
        b.innerHTML = KB_BACK;
      } else {
        b.dataset.key = k;
        b.textContent = k;
      }
      r.append(b);
    }
    kb.append(r);
  }
  initKeyboard(kb, (b) => typeKey(b.dataset.key));
  kb.hidden = false;
  $('#screen-game').classList.add('tn-has-kb');
  // The box shows what's typed; tapping it opens nothing.
  $('#answer').readOnly = true;
  $('#answer').inputMode = 'none';
}

/** A key of the game's keyboard: a letter (capital at the start of a word), a space, or Padam. */
function typeKey(k) {
  if (session?.phase !== 'play') return;
  const input = $('#answer');
  let v = input.value;
  if (k === 'back') v = v.slice(0, -1);
  else if (k === ' ') { if (v && !v.endsWith(' ')) v += ' '; }
  else v += !v || v.endsWith(' ') ? k : k.toLowerCase();
  input.value = v.slice(0, MAX_TYPED);
  renderSuggestions();
}

function submitTyped() {
  const text = $('#answer').value;
  if (!text.trim()) return;
  // Only a country's full name (Malay, English or another listed one), or a pick from the list.
  const id = findCountry(text);
  if (!id) return toast('Taip nama penuh negara, atau pilih daripada senarai.');
  $('#answer').value = '';
  renderSuggestions();
  guess(id);
}

// ---------- hints: one Petunjuk button, its menu of four ----------

function openHintMenu() {
  if (session?.phase !== 'play') return;
  $('#hint-menu').hidden = false;
  $('#btn-hints').setAttribute('aria-expanded', 'true');
  $('#hint-menu .tn-hint-opt:not(:disabled)')?.focus({ preventScroll: true });
}

function closeHintMenu() {
  $('#hint-menu').hidden = true;
  $('#btn-hints').setAttribute('aria-expanded', 'false');
}

/** The menu's options (used ones ticked off), the button's count, and the line of what they gave. */
function renderHints() {
  const r = session.round;
  const keys = hintsFor(session.level);
  for (const b of document.querySelectorAll('.tn-hint-opt')) {
    b.hidden = !keys.includes(b.dataset.hint);
    const used = r.hints.has(b.dataset.hint);
    b.disabled = used;
    b.querySelector('em').textContent = used ? '✓' : hintLabel(b.dataset.hint);
  }
  const left = keys.filter((k) => !r.hints.has(k)).length;
  $('#hints-left').textContent = left ? `${left}` : '';
  $('#btn-hints').disabled = !left;
  $('#btn-hints').setAttribute('aria-label', `Petunjuk, ${left} lagi`);

  const line = $('#hint-line');
  line.replaceChildren();
  const item = (label, value) => {
    const span = document.createElement('span');
    span.append(`${label}: `);
    const b = document.createElement('b');
    b.textContent = value;
    span.append(b);
    line.append(span);
  };
  if (r.hints.has('huruf')) item('Huruf pertama', firstLetter(r.id));
  if (r.hints.has('bendera')) {
    const span = document.createElement('span');
    span.className = 'tn-hint-flag';
    const img = new Image();
    img.alt = 'Bendera negara ini';
    img.width = 40;
    img.height = 30;
    // If the picture can't load (offline), the emoji flag instead.
    img.onerror = () => { span.textContent = flag(r.id) || '🏳️'; };
    img.src = flagImage(countryById.get(r.id).iso);
    span.append(img);
    line.append(span);
  }
  if (r.hints.has('ibu')) {
    const { continent, capital } = capitalHint(r.id);
    item('Benua', continent);
    if (capital) item('Ibu negara', capital);
    else line.append(Object.assign(document.createElement('span'), { textContent: 'Ibu negaranya senama dengan negara itu' }));
  }
  line.hidden = !line.childElementCount;
}

/**
 * A hint, once a country: Zoom Keluar's points off the score at once (named or not); the
 * others × the country's points (rules.js).
 */
function useHint(key) {
  const s = session;
  closeHintMenu();
  if (!s || s.phase !== 'play' || s.round.hints.has(key) || !hintsFor(s.level).includes(key)) return;
  const r = s.round;
  const { cost = 0, name } = HINTS[key];
  r.hints.add(key);
  r.hintCost += cost;
  s.score -= cost;
  $('#game-score').textContent = signed(s.score).replace(/^\+/, '');
  playSound('tap');
  appsWargaHaptic('selection');
  if (key === 'zoom') r.boost = ZOOM_OUT;
  renderHints();
  const said = {
    zoom: 'pandangan lebih luas',
    huruf: `huruf pertama ${firstLetter(r.id)}`,
    bendera: 'bendera dipaparkan',
    ibu: (({ continent, capital }) => `benua ${continent}${capital ? `, ibu negara ${capital}` : ''}`)(capitalHint(r.id)),
  }[key];
  announce(`${name}: ${said}. ${hintLabel(key)}.`);
}

function endRound(named, reason) {
  const s = session;
  if (!s || s.phase !== 'play') return;
  const r = s.round;
  clearInterval(s.clock);
  closeHintMenu();
  const secondsLeft = Math.max(0, ROUND_S - elapsedOf(r));
  const { points } = roundPoints({ level: s.level, named, secondsLeft, wrong: r.wrong, streak: s.streak, hints: r.hints });
  r.named = named;
  r.taken = ROUND_S - secondsLeft;
  s.phase = 'reveal';
  s.score += points;
  s.streak = named ? s.streak + 1 : 0;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  // A country's points in the list: what it earned less the hints used on it.
  s.results.push({ id: r.id, named, points: points - r.hintCost, reason });
  paintGlobe();
  globe.setAltitude(Math.max(r.floor, r.close * 1.6, 0.5));
  playSound(named ? 'right' : 'wrong');
  appsWargaHaptic('notification', named ? 'success' : 'error');
  saveDaily();
  renderReveal(reason, points);
}

const TAG = { named: 'Jawapan tepat!', time: 'Masa tamat!', tries: 'Tekaan salah', pas: 'Dilangkau' };

/** The answer card: the country, its capital and continent, the points and the time taken. */
function renderReveal(reason, points) {
  const s = session, r = s.round, c = countryById.get(r.id), lv = LEVELS[s.level];
  $('#game-score').textContent = signed(s.score).replace(/^\+/, '');
  $('#play-controls').hidden = true;
  $('#suggest').hidden = true;
  $('#reveal').hidden = false;
  $('.tn-hints').hidden = true; // no hints for a country answered
  $('#reveal').classList.toggle('ok', r.named);
  $('#rv-tag').textContent = TAG[reason] ?? 'Tidak tepat';
  $('#rv-flag').textContent = flag(r.id) || '🏳️';
  $('#rv-name').textContent = c.name;
  const en = englishName(c);
  $('#rv-en').textContent = en.toLowerCase() === c.name.toLowerCase() ? c.continent : `${en} · ${c.continent}`;
  $('#rv-capital').textContent = c.capital ?? '–';
  const net = points - r.hintCost;
  $('#rv-points').textContent = signed(net);
  $('#rv-points').classList.toggle('neg', net < 0);
  $('#rv-time').textContent = `${r.taken.toFixed(1)} s`; // the whole clock when it ran out
  const over = lv.endless && !r.named || (!lv.endless && s.asked.length >= ROUNDS);
  $('#rv-final').hidden = !over;
  if (over) {
    const correct = s.results.filter((x) => x.named).length;
    $('#rv-total').textContent = `${number(Math.max(0, s.score))} mata`;
    $('#rv-final-text').textContent = lv.endless
      ? `Rekod berturut-turut: ${correct} negara`
      : `Ketepatan: ${correct} daripada ${s.results.length} negara`;
  }
  $('#rv-next').textContent = over ? 'Lihat Keputusan →' : 'Seterusnya →';
  $('#rv-next').focus({ preventScroll: true });
  announce(`${r.named ? 'Betul' : 'Jawapan'}: ${c.name}. ${signed(net)} mata.`);
}

function next() {
  const s = session;
  if (!s || s.phase !== 'reveal') return;
  const lv = LEVELS[s.level];
  const last = s.results[s.results.length - 1];
  if (lv.endless && !last.named) return finish('missed');
  if (!lv.endless && s.asked.length >= ROUNDS) return finish('all');
  playSound('tap');
  nextRound();
}

function announce(text) { $('#sr').textContent = text; }

// ---------- leaving, ending ----------

function askLeave() {
  const s = session;
  const done = s.results.length;
  $('#leave-title').textContent = s.daily ? 'Tamatkan Cabaran Harian?' : 'Tamatkan permainan?';
  $('#leave-text').textContent = s.daily
    ? `Anda hanya ada satu cubaan hari ini. Jika tamat sekarang, cubaan ini dikira dengan ${done} negara setakat ini.`
    : `${done} negara selesai, ${number(s.score)} mata. Tamatkan dan kira markah sekarang?`;
  const dlg = $('#dlg-leave');
  if (!dlg.open) dlg.showModal();
}

function quitGame() {
  if (underWay()) return askLeave();
  go('');
}

function dropGame() {
  if (!session) return;
  clearInterval(session.clock);
  session = null;
  globe?.stop();
}

/** Cabaran Harian so far, kept on the phone in case the app is closed mid-game (then it counts). */
function saveDaily() {
  const s = session;
  if (!s?.daily || s.phase === 'over') return;
  storeSet(K.daily, { date: s.date, status: 'playing', result: resultOf(s, 'closed') });
}

/** Opening the game with today's Cabaran Harian still marked as playing: it was cut off, and counts. */
function settleClosedDaily() {
  const d = todaysDaily();
  if (d?.status !== 'playing' || session || !d.result) return;
  record({ ...d.result, reason: 'closed' });
  toast('Cabaran Harian yang terhenti tadi telah direkodkan.');
}

const REASON = {
  all: 'Semua negara selesai.',
  missed: 'Survival tamat: satu negara terlepas.',
  quit: 'Anda menamatkan permainan lebih awal.',
  closed: 'Permainan ditutup sebelum tamat. Dikira dengan negara setakat itu.',
};

function resultOf(s, reason) {
  return {
    daily: s.daily, date: s.date, level: s.level, reason,
    points: Math.max(0, s.score), // hints may take it below 0 during a game; a game counts at least 0
    correct: s.results.filter((r) => r.named).length,
    played: s.results.length,
    bestStreak: s.bestStreak,
    rows: s.results.map((r) => [r.id, r.named ? 1 : 0, r.points]),
    seconds: s.startedAt ? Math.min(86400, Math.max(1, Math.round((Date.now() - s.startedAt) / 1000))) : 1,
  };
}

function record(result) {
  lastResult = { ...result, submit: { status: 'pending' } };
  const t = stats();
  const best = result.points > t.best;
  t.played += 1;
  t.best = Math.max(t.best, result.points);
  storeSet(K.stats, t);
  lastResult.best = best && t.played > 1;
  if (result.daily) {
    storeSet(K.daily, { date: result.date, status: 'done', result });
    recordProgress({ date: result.date, status: 'done', won: result.correct === ROUNDS, score: result.points });
  }
  submitResult(lastResult);
}

function finish(reason) {
  const s = session;
  if (!s || s.phase === 'over') return;
  clearInterval(s.clock);
  // A round still running when the game is ended counts as missed.
  if (s.phase === 'play' && s.round) s.results.push({ id: s.round.id, named: false, points: -s.round.hintCost, reason: 'pas' });
  s.phase = 'over';
  s.leaving = true;
  if ($('#dlg-leave').open) $('#dlg-leave').close();
  if (s.daily || s.results.length) {
    record(resultOf(s, reason));
    playSound('done');
    appsWargaHaptic('notification', 'success');
    dropGame();
    return go('tamat', { replace: true });
  }
  dropGame();
  go('');
}

// ---------- result ----------

function renderResult() {
  const r = lastResult;
  show('result');
  const lv = LEVELS[r.level] ?? LEVELS.biasa;
  $('#res-mode').textContent = r.daily ? `Cabaran Harian · ${r.date}` : `Main Bebas · ${lv.name}`;
  $('#res-points').textContent = number(r.points);
  $('#res-correct').textContent = `${r.correct}/${r.played}`;
  $('#res-time').textContent = clock(r.seconds);
  $('#res-streak').textContent = String(r.bestStreak ?? 0);
  $('#res-reason').textContent = `${REASON[r.reason] ?? ''}${r.best ? ' Markah terbaik anda!' : ''}`;
  $('#res-list').innerHTML = (r.rows ?? []).map(([id, ok, pts]) => {
    const c = countryById.get(id);
    return `<li class="${ok ? 'ok' : 'miss'}"><span class="tn-mark" aria-hidden="true">${ok ? '✓' : '✗'}</span><b>${flagHtml(id)}${esc(c?.name ?? id)}</b><small>${esc(c?.capital ?? '')}</small><em>${signed(pts)}</em></li>`;
  }).join('');
  $('#res-again').textContent = r.daily ? 'Main Bebas' : 'Main Lagi';
  renderSubmit();
}

function renderSubmit() {
  if (!lastResult || document.body.dataset.screen !== 'result') return;
  const r = lastResult;
  const box = $('#res-submit');
  box.replaceChildren();
  box.className = 'res-submit';
  const st = r.submit?.status ?? 'done';
  box.textContent = st === 'offline' ? 'Papan markah belum dikonfigurasi. Markah disimpan dalam peranti ini sahaja.'
    : st === 'sending' || st === 'pending' ? 'Menghantar markah…'
      : st === 'done' ? 'Markah direkodkan.'
        : st === 'dup' ? 'Markah Cabaran Harian anda sudah direkodkan hari ini.'
          : st === 'saved' ? 'Keputusan Cabaran Harian anda hari ini.'
            : `Gagal menghantar: ${r.submit.message}`;
  if (st === 'done' || st === 'dup') box.classList.add('ok');
  if (st === 'error') {
    box.classList.add('err');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-link';
    retry.textContent = 'Cuba semula';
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
    // Cabaran Harian goes with the daily mark and its own day: one a player a day (arked_record's p_daily).
    await lb.recordRound({ game: GAME_ID, profile, points: r.points, seconds: r.seconds, daily: Boolean(r.daily), date: (r.daily && r.date) || todayKL() });
    r.submit = { status: 'done' };
  } catch (err) {
    r.submit = err.code === '23505' ? { status: 'dup' }
      : { status: 'error', message: err.code === '54000' ? 'Terlalu cepat. Tunggu sebentar.' : err.message };
  } finally {
    r.sending = false;
    if (lastResult === r) renderSubmit();
  }
}

async function shareResult() {
  const r = lastResult;
  const lv = LEVELS[r.level] ?? LEVELS.biasa;
  const head = r.daily ? `${TITLE} · Cabaran Harian ${r.date}` : `${TITLE} · ${lv.name}`;
  const marks = (r.rows ?? []).map(([, ok]) => (ok ? '🟩' : '🟥')).join('');
  const text = `${head}\n${r.correct}/${r.played} negara · ${number(r.points)} mata\n${marks}`;
  const url = shareUrl();
  if (await appsWargaShare({ text, url, title: TITLE })) return;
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

function openBoard() { show('board'); board.open(); }

// ---------- wiring ----------

function init() {
  initFromArked();
  initTouchButtons();
  setUpKeyboard();
  initAppsWarga();
  initProfile();
  const help = () => $('#dlg-help').showModal();
  $('#btn-help').addEventListener('click', help);
  $('#help-close').addEventListener('click', () => $('#dlg-help').close());
  $('#btn-hub').addEventListener('click', backToArked);
  $('#btn-close-app').addEventListener('click', closeMiniApp);
  $('#btn-version').addEventListener('click', () => { $('#btn-version').disabled = true; toast('Memuat semula…'); hardReload(); });
  $('#set-borders').addEventListener('click', () => {
    storeSet(K.settings, { ...settings(), borders: !settings().borders });
    renderSettings();
    appsWargaHaptic('selection');
  });
  $('#set-photo').addEventListener('click', () => {
    const photo = !settings().photo;
    storeSet(K.settings, { ...settings(), photo });
    renderSettings();
    appsWargaHaptic('selection');
    if (photo) loadEarth().catch(() => toast('Imej Bumi tidak dapat dimuatkan. Semak sambungan internet.'));
    applyEarth();
  });
  $('#set-sound').addEventListener('click', () => {
    storeSet(K.settings, { ...settings(), sound: !settings().sound });
    renderSettings();
    appsWargaHaptic('selection');
    unlockSound();
    playSound('tap');
  });
  for (const b of document.querySelectorAll('[data-level]')) {
    b.addEventListener('click', () => {
      storeSet(K.settings, { ...settings(), level: b.dataset.level });
      renderSettings();
      appsWargaHaptic('selection');
    });
  }
  $('#btn-daily').addEventListener('click', () => { unlockSound(); go('harian'); });
  $('#btn-free').addEventListener('click', () => { unlockSound(); go('bebas'); });
  $('#btn-board').addEventListener('click', () => go('papan'));
  $('#btn-quit').addEventListener('click', quitGame);
  $('#leave-stay').addEventListener('click', () => $('#dlg-leave').close());
  $('#leave-go').addEventListener('click', () => finish('quit'));
  $('#answer-form').addEventListener('submit', (e) => { e.preventDefault(); submitTyped(); });
  $('#answer').addEventListener('input', renderSuggestions);
  // The phone's keyboard shortens the screen: keep the globe's zoom, so it shows no more of it.
  $('#answer').addEventListener('focus', () => globe?.holdScale(true));
  $('#answer').addEventListener('blur', () => globe?.holdScale(false));
  $('#suggest').addEventListener('click', (e) => {
    const b = e.target.closest('[data-guess]');
    if (!b) return;
    $('#answer').value = '';
    renderSuggestions();
    guess(b.dataset.guess);
  });
  $('#answer-choice').addEventListener('click', (e) => {
    const b = e.target.closest('[data-choice]');
    if (!b || session?.phase !== 'play') return;
    if (elapsedOf(session.round) < MIN_ANSWER_S) return;
    b.classList.add(b.dataset.choice === session.round.id ? 'right' : 'wrong');
    guess(b.dataset.choice);
  });
  $('#btn-hints').addEventListener('click', () => ($('#hint-menu').hidden ? openHintMenu() : closeHintMenu()));
  $('#hint-menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-hint]');
    if (b) useHint(b.dataset.hint);
  });
  // A tap anywhere else, or Esc, closes the menu.
  document.addEventListener('pointerdown', (e) => {
    if (!$('#hint-menu').hidden && !e.target.closest('.tn-hints')) closeHintMenu();
  });
  $('.tn-hints').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#hint-menu').hidden) { e.stopPropagation(); closeHintMenu(); $('#btn-hints').focus(); }
  });
  const pas = () => { if (session?.phase === 'play' && elapsedOf(session.round) >= PAS_AFTER_S) endRound(false, 'pas'); };
  $('#btn-pass').addEventListener('click', pas);
  $('#btn-pass-choice').addEventListener('click', pas);
  // Esc closes the suggestions.
  $('#answer').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#suggest').hidden = true; });
  $('#rv-next').addEventListener('click', next);
  $('#res-home').addEventListener('click', () => go(''));
  $('#res-again').addEventListener('click', () => go('bebas', { replace: true }));
  $('#res-share').addEventListener('click', shareResult);
  $('#res-board').addEventListener('click', () => go('papan'));
  $('#btn-board-back').addEventListener('click', () => go(''));
  // 1–4 pick a choice (Mudah); Enter or Space goes on from a country's answer.
  document.addEventListener('keydown', (e) => {
    if (document.body.dataset.screen !== 'game' || !session || document.querySelector('dialog[open]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (session.phase === 'reveal' && (e.key === 'Enter' || e.key === ' ') && !e.target.closest?.('button')) { e.preventDefault(); return next(); }
    if (session.phase === 'play' && session.round.choices && /^[1-4]$/.test(e.key)) {
      const b = document.querySelectorAll('.tn-choice')[Number(e.key) - 1];
      if (b) { e.preventDefault(); b.click(); }
    }
    // A hardware keyboard on a touch screen (the answer box takes no typing there).
    if (session.phase === 'play' && $('#answer').readOnly && !$('#answer-type').hidden && !e.target.closest?.('.tn-hint-menu')) {
      // (Space and Enter on a focused button press it; Enter in the box already sends the form.)
      const onControl = e.target.closest?.('button, form');
      if (/^[a-z]$/i.test(e.key)) typeKey(e.key.toUpperCase());
      else if ((e.key === ' ' && !onControl) || e.key === '-') typeKey(' ');
      else if (e.key === 'Backspace') typeKey('back');
      else if (e.key === 'Enter' && !onControl) submitTyped();
      else return;
      e.preventDefault();
    }
  });
  window.addEventListener('pagehide', saveDaily);
  window.addEventListener('hashchange', route);
  settleClosedDaily();
  if (!storeGet(K.seenHelp, false)) {
    storeSet(K.seenHelp, true);
    help();
  }
  route();
  // The globe and the map load while the home screen shows.
  setTimeout(() => {
    loadWorld().catch(() => {});
    if (settings().photo) loadEarth().catch(() => {});
  }, 300);
  if (new URLSearchParams(location.search).has('debug')) {
    window.__tn = { get session() { return session; }, get result() { return lastResult; }, get globe() { return globe; } };
  }
  requestAnimationFrame(() => notifyAppReady());
}

init();
