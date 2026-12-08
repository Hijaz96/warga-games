// Guru Vokal: screens, the stage map, the voice range, a run (js/rules.js) drawn by js/render.js and
// flown by the voice alone (js/mic.js), pause, results, Cabaran Harian and the board.
import { LEVELS, STAGES, levelByN, stageOf, makeCourse, dailyLevel, dailyCourse } from './levels.js';
import { newRun, advance, hover, starsFor, noteToY, createSinger, HEARTS, MAX_POINTS, VOICE_PRESETS, DEFAULT_RANGE } from './rules.js';
import { noteName } from './pitch.js';
import { openMic, micSupported, micHost, micMessage as micText, appMicBlocked } from './mic.js';
import { createRenderer } from './render.js';
import { setMuted, unlockSound, audioContext, play as playSound } from './sound.js';
import { initAppsWarga, appsWargaHaptic, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import { todayKL } from '../../shared/rng.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';
import { initTouchButtons } from '../../shared/touch-buttons.js';
import { icon } from '../../shared/icons.js';

const GAME_ID = 'guru-vokal';
const board = createBoard({ game: GAME_ID }); // Papan Markah (shared/board.js)
const SCREENS = ['home', 'game', 'result', 'board'];
const K = {
  stats: 'guru-vokal.stats', // { played, best }
  progress: 'guru-vokal.progress', // { levels: { [n]: { stars, best } } }
  settings: 'guru-vokal.settings', // { sound, range ({ lo, hi } MIDI), level }
  daily: 'guru-vokal.daily', // today's Cabaran Harian: { date, status ('playing' · 'done'), result }
  live: 'guru-vokal.live', // a run under way: { daily, date, n, startedAt }, so a daily one cut off counts
  seenHelp: 'guru-vokal.seenHelp',
};
const PRESET_NAMES = { biasa: 'Suara biasa', rendah: 'Suara rendah', tinggi: 'Suara tinggi' };
const MIN_SPAN = 7;
const DEBUG = new URLSearchParams(location.search).get('debug');
const $ = (sel) => document.querySelector(sel);
const number = (n) => Number(n).toLocaleString('ms-MY');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const dialogOpen = () => Boolean(document.querySelector('dialog[open]'));

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }
function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}
/** A star, lit or not (the result and the map). */
function star(on) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ico ico-star ${on ? 'on' : 'off'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="${on ? '#ffc107' : '#d6cfe0'}" stroke="${on ? '#b8860b' : '#b9afc6'}" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  return t.content.firstChild;
}

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- saved state ----------

function settings() {
  const s = { sound: true, range: null, level: 1, ...storeGet(K.settings, {}) };
  if (!(s.range && Number.isFinite(s.range.lo) && s.range.hi - s.range.lo >= MIN_SPAN)) s.range = null;
  s.level = Math.max(1, Math.min(LEVELS.length, Number(s.level) || 1));
  if (s.level > openUpTo()) s.level = openUpTo();
  return s;
}
function saveSettings(patch) { storeSet(K.settings, { ...storeGet(K.settings, {}), ...patch }); }
const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });
const progress = () => ({ levels: {}, ...storeGet(K.progress, {}) });
const levelProgress = (n) => progress().levels[n] ?? { stars: 0, best: 0 };
/** The highest level open: the first one not yet cleared (all of them once the last is). */
function openUpTo() {
  const p = progress();
  let n = 1;
  while (n < LEVELS.length && p.levels[n]?.stars > 0) n++;
  return n;
}
const totalStars = () => Object.values(progress().levels).reduce((a, l) => a + (l.stars || 0), 0);
const rangeText = (r) => `${noteName(r.lo)} – ${noteName(r.hi)}`;
/** The range the bird follows: the player's own once calibrated, otherwise Suara biasa. */
const playRange = (s = settings()) => s.range ?? DEFAULT_RANGE;
const rangeHint = (s = settings()) => (s.range ? `Julat anda: ${rangeText(s.range)}` : `Suara biasa (${rangeText(DEFAULT_RANGE)}) · kalibrasi untuk lebih tepat`);

// ---------- the microphone, shared by calibration and the game ----------

let mic = null;
let micOpening = null;
async function ensureMic() {
  if (mic?.live) return mic;
  micOpening ??= openMic(unlockSound()).then((m) => { mic = m; return m; }).finally(() => { micOpening = null; });
  return micOpening;
}
function releaseMic() {
  mic?.close();
  mic = null;
}
// Where the game runs (a browser, or AppsWarga and which switches it has): known once the
// bridge answers; until then, the browser's wording.
let host = { app: false };
const micMessage = (err) => micText(err, host);

/**
 * session: { level, course, run, daily, date, range, phase ('intro' · 'count' · 'play' · 'over'),
 * count (seconds left), paused, leaving, voice, auto (a made-up singer, ?debug=auto),
 * test, startedAt, hintLeft }. null when no run is open.
 */
let session = null;
let lastResult = null;
let renderer = null;

// ---------- routing (as in the other games: no game entry is left under home) ----------

let raf = 0, lastTs = 0;
function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
  cancelAnimationFrame(raf);
  if (name === 'game') { lastTs = 0; raf = requestAnimationFrame(frame); }
  else releaseMic();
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
  if (name === 'main' || name === 'harian') {
    if (session) return show('game');
    return withProfile(name === 'harian' ? startDaily : () => startGame(false), { onCancel: () => go('') });
  }
  // The phone's Back during a run under way: stay and ask first.
  if (mustAsk()) {
    history.pushState({ up: true }, '', session.daily ? '#/harian' : '#/main');
    return askLeave();
  }
  leaveRun();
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
  $('#set-range-hint').textContent = rangeHint(s);
  // The game is played by voice only: say so up front where the browser can't give a microphone,
  // or where AppsWarga surely won't (the hub's Microphone switch off).
  const note = $('#mic-note');
  if (appMicBlocked(host) === 'off') {
    note.textContent = micMessage({ kind: 'denied' });
    note.hidden = false;
  } else note.hidden = micSupported();
}

function renderMap() {
  const s = settings();
  const p = progress();
  const open = openUpTo();
  const list = $('#gv-stages');
  list.replaceChildren();
  STAGES.forEach((st, si) => {
    const li = h('li', 'gv-stage-row');
    li.dataset.stage = st.id;
    const name = h('span', 'gv-stage-name');
    name.append(h('b', null, `${si + 1}. ${st.name}`), h('small', null, st.place));
    const row = h('span', 'gv-levels');
    for (const lv of LEVELS.filter((l) => l.stage === st.id)) {
      const b = h('button', 'gv-lv');
      b.type = 'button';
      const stars = p.levels[lv.n]?.stars ?? 0;
      if (lv.n > open) {
        b.disabled = true;
        b.append(icon('lock'));
        b.setAttribute('aria-label', `Level ${lv.n}, ${lv.name}: berkunci`);
      } else {
        b.append(h('span', null, String(lv.n)));
        const sm = h('small');
        for (let k = 0; k < 3; k++) sm.append(h('span', k < stars ? '' : 'off', '★'));
        b.append(sm);
        b.setAttribute('aria-label', `Level ${lv.n}, ${lv.name}: ${stars} bintang`);
        if (lv.n === s.level) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => {
          saveSettings({ level: lv.n });
          appsWargaHaptic('selection');
          go('main');
        });
      }
      row.append(b);
    }
    li.append(name, row);
    list.append(li);
  });
  const cleared = Object.values(p.levels).filter((l) => l.stars > 0).length;
  $('#map-progress').textContent = `${cleared} / ${LEVELS.length} lulus`;
  const lv = levelByN(s.level);
  $('#btn-play').textContent = `Main Level ${lv.n}: ${lv.name}`;
}

// ---------- Cabaran Harian ----------

const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };

/** Tells Arked Warga what was played (arked.game.guru-vokal): when, and today's Cabaran Harian. */
function recordProgress(daily) {
  const prev = readShared(gameKey(GAME_ID)) ?? {};
  const keep = prev.daily?.date === todayKL() ? prev.daily : null;
  writeShared(gameKey(GAME_ID), { ...prev, lastPlayedAt: Date.now(), daily: daily === undefined ? keep : daily });
}

function renderDaily() {
  const date = todayKL();
  $('#daily-date').textContent = new Intl.DateTimeFormat('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
  const d = todaysDaily();
  const stage = stageOf(dailyLevel(date));
  if (d?.status === 'done') {
    const r = d.result;
    $('#daily-status').textContent = r.cleared ? `Lulus dengan ${number(r.points)} mata. Laluan baharu esok!` : `Selesai: ${number(r.points)} mata. Cuba lagi esok!`;
    $('#btn-daily').textContent = 'Keputusan';
  } else {
    $('#daily-status').textContent = `Hari ini di ${stage.name}. Laluan yang sama untuk semua pemain, satu cubaan.`;
    $('#btn-daily').textContent = 'Main';
  }
}

function startDaily() {
  const d = todaysDaily();
  if (d?.status === 'done') {
    lastResult = { ...d.result, submit: { status: 'saved' } };
    return go('tamat', { replace: true });
  }
  startGame(true);
}

/** A daily run cut off (the app closed, the page reloaded) counts, with nothing: today's try is used. */
function settleCutOff() {
  const live = storeGet(K.live, null);
  if (!live) return;
  storeSet(K.live, null);
  if (!live.daily) return;
  const level = dailyLevel(live.date);
  const r = {
    cleared: false, quit: true, points: 0, stars: 0, daily: true, date: live.date, n: 0, name: level.name, stage: level.stage,
    gates: 0, gatesTotal: level.gates, notes: 0, notesTotal: 0, hearts: 0, seconds: 1, submit: { status: 'pending' }, test: false,
  };
  storeSet(K.daily, { date: live.date, status: 'done', result: r });
  if (live.date === todayKL()) recordProgress({ date: live.date, status: 'done', score: 0 });
  submitResult(r);
  toast('Cabaran Harian yang terhenti tadi telah dikira.');
}

function renderHome() {
  show('home');
  renderSettings();
  renderMap();
  renderDaily();
  const t = stats();
  $('#st-stars').textContent = `${totalStars()}/${LEVELS.length * 3}`;
  $('#st-best').textContent = number(t.best);
  $('#st-cleared').textContent = Object.values(progress().levels).filter((l) => l.stars > 0).length;
}

// ---------- calibration ----------

/** { which ('lo' · 'hi'), until, heard: [MIDI] } while recording. */
let cal = null;
async function openCalibration() {
  unlockSound();
  const r = settings().range;
  cal = { lo: r?.lo ?? null, hi: r?.hi ?? null, rec: null, raf: 0, last: 0 };
  // Back to the default: only once the player has a range of their own.
  $('#cal-reset').hidden = !r;
  $('#cal-lo').textContent = cal.lo == null ? '–' : noteName(cal.lo);
  $('#cal-hi').textContent = cal.hi == null ? '–' : noteName(cal.hi);
  $('#cal-msg').textContent = 'Membuka mikrofon…';
  $('#cal-save').disabled = cal.lo == null || cal.hi == null;
  for (const b of ['#cal-rec-lo', '#cal-rec-hi']) { $(b).disabled = true; $(b).classList.remove('rec'); $(b).textContent = 'Rakam'; }
  const dlg = $('#dlg-cal');
  if (!dlg.open) dlg.showModal();
  try {
    await ensureMic();
  } catch (err) {
    if (!cal) return;
    $('#cal-msg').textContent = `${micMessage(err)} Anda masih boleh pilih julat sedia ada di bawah.`;
    return;
  }
  if (!cal || !dlg.open) return;
  $('#cal-msg').textContent = 'Tekan Rakam, kemudian dengung nada itu selama 2 saat.';
  $('#cal-rec-lo').disabled = false;
  $('#cal-rec-hi').disabled = false;
  const tick = (now) => {
    if (!cal || !$('#dlg-cal').open) return;
    cal.raf = requestAnimationFrame(tick);
    const dt = cal.last ? Math.min(0.1, (now - cal.last) / 1000) : 1 / 60;
    cal.last = now;
    const v = mic?.sample(dt);
    if (!v) return;
    $('#cal-note').textContent = v.voiced ? noteName(v.midi) : '–';
    $('#cal-level').style.transform = `scaleX(${Math.min(1, v.level * 12).toFixed(3)})`;
    const rec = cal.rec;
    if (!rec) return;
    if (v.voiced) rec.heard.push(v.midi);
    if (now >= rec.until) finishRecording();
  };
  cal.raf = requestAnimationFrame(tick);
}

function startRecording(which) {
  if (!cal || !mic) return;
  if (cal.rec) finishRecording();
  cal.rec = { which, until: performance.now() + 2200, heard: [] };
  const b = $(which === 'lo' ? '#cal-rec-lo' : '#cal-rec-hi');
  b.classList.add('rec');
  b.textContent = 'Merakam…';
  $('#cal-msg').textContent = which === 'lo' ? 'Dengung nada RENDAH yang selesa: "ooo"…' : 'Dengung nada TINGGI yang selesa: "ooo"…';
}

function finishRecording() {
  const rec = cal?.rec;
  if (!rec) return;
  cal.rec = null;
  const b = $(rec.which === 'lo' ? '#cal-rec-lo' : '#cal-rec-hi');
  b.classList.remove('rec');
  b.textContent = 'Rakam semula';
  if (rec.heard.length < 25) {
    $('#cal-msg').textContent = 'Suara tidak jelas kedengaran. Dekatkan mulut ke mikrofon dan cuba lagi.';
    return;
  }
  const sorted = rec.heard.sort((a, b) => a - b);
  const m = sorted[sorted.length >> 1];
  cal[rec.which] = Math.round(m * 2) / 2;
  $(rec.which === 'lo' ? '#cal-lo' : '#cal-hi').textContent = noteName(cal[rec.which]);
  appsWargaHaptic('selection');
  const both = cal.lo != null && cal.hi != null;
  $('#cal-save').disabled = !both;
  $('#cal-msg').textContent = both ? 'Siap! Tekan Simpan.' : rec.which === 'lo' ? 'Bagus. Sekarang rakam nada tinggi.' : 'Bagus. Sekarang rakam nada rendah.';
}

function usePreset(name) {
  if (!cal) return;
  Object.assign(cal, VOICE_PRESETS[name]);
  $('#cal-lo').textContent = noteName(cal.lo);
  $('#cal-hi').textContent = noteName(cal.hi);
  $('#cal-save').disabled = false;
  $('#cal-msg').textContent = `${PRESET_NAMES[name]}: ${noteName(cal.lo)} – ${noteName(cal.hi)}. Tekan Simpan.`;
}

/** Keeps a range (null: back to Suara biasa) for the next runs, and for the one waiting to start. */
function setRange(range) {
  // Suara biasa is the default: keep it as "no range of your own", so it reads as the default.
  const own = range && !(range.lo === DEFAULT_RANGE.lo && range.hi === DEFAULT_RANGE.hi) ? range : null;
  saveSettings({ range: own });
  if (session) session.range = own ?? DEFAULT_RANGE;
}

function closeCalibration(save) {
  if (!cal) return;
  const c = cal;
  cancelAnimationFrame(c.raf);
  cal = null;
  if (save && c.lo != null && c.hi != null) {
    let lo = Math.min(c.lo, c.hi), hi = Math.max(c.lo, c.hi);
    // Too narrow a range makes the bird jumpy: widen it round its middle.
    if (hi - lo < MIN_SPAN) { const mid = (lo + hi) / 2; lo = mid - MIN_SPAN / 2; hi = mid + MIN_SPAN / 2; toast('Julat itu sempit: kami lebarkan sedikit.'); }
    setRange({ lo, hi });
  }
  if ($('#dlg-cal').open) $('#dlg-cal').close();
  releaseMic(); // the run opens its own when it starts
  renderSettings();
  if (session) renderIntro();
}

/** Set semula: forget the player's own range and fly with Suara biasa again. */
function resetRange() {
  if (!cal) return;
  cal.lo = cal.hi = null;
  closeCalibration(false);
  setRange(null);
  renderSettings();
  if (session) renderIntro();
  appsWargaHaptic('selection');
  toast(`Julat suara diset semula ke Suara biasa (${rangeText(DEFAULT_RANGE)}).`);
}

// ---------- the run ----------

function ensureRenderer() {
  renderer ??= createRenderer($('#gv-canvas'), {
    topInset: () => $('#gv-hud').getBoundingClientRect().bottom - $('#gv-stage').getBoundingClientRect().top,
  });
  return renderer;
}

function startGame(daily = false) {
  unlockSound();
  const s0 = settings();
  const date = todayKL();
  const level = daily ? dailyLevel(date) : levelByN(s0.level);
  const course = daily ? dailyCourse(date) : makeCourse(level);
  show('game');
  ensureRenderer();
  renderer.resize();
  renderer.setStage(level.stage);
  session = {
    level, course, run: newRun(level, course), daily, date: daily ? date : null, range: playRange(s0), phase: 'intro', count: 0,
    paused: false, leaving: false, voice: null, auto: DEBUG === 'auto' ? createSinger() : null, test: Boolean(DEBUG),
    startedAt: 0, hintLeft: 0, shownPoints: 0,
  };
  if (DEBUG) window.__gv = { get session() { return session; } };
  if (!daily) recordProgress();
  $('#game-title').textContent = daily ? 'Cabaran Harian' : `Level ${level.n} · ${level.name}`;
  $('#gv-notes-t').textContent = course.notes.length;
  renderHud();
  $('#gv-pause').hidden = true;
  $('#gv-count').hidden = true;
  $('#gv-hint').hidden = true;
  renderIntro();
  $('#gv-intro').hidden = false;
  $('#btn-start').focus({ preventScroll: true });
  if (session.auto) beginCountdown();
}

function renderIntro() {
  const s = session;
  if (!s) return;
  const st = stageOf(s.level);
  // One part a line (pre-line in guru.css): the stage, its name, the level.
  $('#intro-stage').textContent = (s.daily ? ['Cabaran Harian', st.name] : [`Pentas ${STAGES.indexOf(st) + 1}`, st.name, `Level ${s.level.n}`]).join('\n');
  $('#intro-name').textContent = s.level.name;
  $('#intro-tip').textContent = s.level.tip;
  // Calibrating is optional: without it the bird follows Suara biasa.
  $('#intro-mode').textContent = settings().range
    ? `Kawalan suara · julat anda ${rangeText(s.range)}`
    : `Kawalan suara · Suara biasa ${rangeText(s.range)}. Nada terlalu tinggi atau rendah? Kalibrasi suara anda.`;
  $('#btn-start').textContent = 'Mula';
}

function showMicError(err) {
  const el = $('#intro-err');
  el.textContent = micMessage(err);
  el.hidden = false;
}

/** Mula: the microphone, then the countdown. */
async function startPressed() {
  const s = session;
  if (!s || s.phase !== 'intro') return;
  unlockSound();
  $('#intro-err').hidden = true;
  if (!s.auto) {
    $('#btn-start').disabled = true;
    try {
      await ensureMic();
    } catch (err) {
      showMicError(err);
      return;
    } finally {
      $('#btn-start').disabled = false;
    }
    // Left while the microphone was opening: close it again.
    if (session !== s) return releaseMic();
    if (s.phase !== 'intro') return;
  }
  beginCountdown();
}

function beginCountdown(seconds = 3) {
  const s = session;
  if (!s) return;
  $('#gv-intro').hidden = true;
  s.phase = 'count';
  s.count = seconds;
  s.lastCount = 0;
  showHint('Cari nada anda: nyanyi tinggi, burung naik');
}

function beginRun() {
  const s = session;
  s.phase = 'play';
  $('#gv-count').hidden = true;
  playSound('go');
  if (!s.startedAt) {
    s.startedAt = Date.now();
    if (!s.test) {
      storeSet(K.live, { daily: s.daily, date: s.date, n: s.level.n, startedAt: s.startedAt });
      if (s.daily) {
        storeSet(K.daily, { date: s.date, status: 'playing' });
        recordProgress({ date: s.date, status: 'playing' });
      }
    }
  }
  s.hintLeft = 5;
}

function showHint(text) {
  const el = $('#gv-hint');
  el.textContent = text;
  el.hidden = !text;
}

function renderHud(pop = false) {
  const s = session;
  if (!s) return;
  const r = s.run;
  const hearts = $('#gv-hearts');
  if (hearts.children.length !== HEARTS) {
    hearts.replaceChildren();
    for (let k = 0; k < HEARTS; k++) hearts.append(icon('heart'));
  }
  [...hearts.children].forEach((el, k) => {
    el.classList.toggle('lost', k >= r.hearts);
    if (pop && k === r.hearts) { el.classList.remove('pop'); void el.getBoundingClientRect(); el.classList.add('pop'); }
  });
  hearts.setAttribute('aria-label', `Nyawa ${r.hearts} daripada ${HEARTS}`);
  $('#gv-notes-n').textContent = r.notes;
  $('#gv-points').textContent = number(r.points);
}

function bump(sel) {
  if (reduceMotion()) return;
  const el = $(sel);
  el.classList.remove('bump');
  void el.getBoundingClientRect();
  el.classList.add('bump');
}

/** Whether leaving now ends a run that is recorded (any points, or today's one try). */
const mustAsk = () => Boolean(session && !session.leaving && session.phase === 'play' && (session.daily || session.run.points > 0));

function askLeave() {
  pause();
  $('#leave-title').textContent = session?.daily ? 'Tamatkan Cabaran Harian?' : 'Tamatkan larian?';
  $('#leave-text').textContent = session?.daily
    ? 'Anda hanya ada satu cubaan hari ini. Jika keluar sekarang, cubaan ini tamat dengan markah setakat ini.'
    : 'Larian ini tamat dan markah setakat ini direkodkan.';
  const dlg = $('#dlg-leave');
  if (!dlg.open) dlg.showModal();
}

function confirmLeave() {
  $('#dlg-leave').close();
  if (!session) return;
  session.leaving = true;
  go('');
}

/** Leaving the game screen: a run with points (or today's try) is recorded; otherwise it's dropped. */
function leaveRun() {
  const s = session;
  if (!s) return;
  if (s.phase === 'play' && (s.daily || s.run.points > 0)) finish({ quit: true, navigate: false });
  else if (!s.test) storeSet(K.live, null);
  endSession();
}

function endSession() {
  if ($('#dlg-leave').open) $('#dlg-leave').close();
  $('#gv-pause').hidden = true;
  $('#gv-intro').hidden = true;
  $('#gv-count').hidden = true;
  releaseMic();
  session = null;
}

// ---------- pause ----------

function pause() {
  const s = session;
  if (!s || s.paused || (s.phase !== 'play' && s.phase !== 'count')) return;
  s.paused = true;
  releaseMic(); // never listening while nobody plays
  $('#gv-count').hidden = true;
  $('#gv-pause').hidden = false;
  $('#btn-pause').setAttribute('aria-label', 'Sambung');
}

async function resume() {
  const s = session;
  if (!s || !s.paused) return;
  unlockSound();
  if (!s.auto) {
    try {
      await ensureMic();
    } catch (err) {
      toast(micMessage(err));
      return;
    }
  }
  if (session !== s) return releaseMic();
  if (!s.paused) return;
  s.paused = false;
  $('#gv-pause').hidden = true;
  $('#btn-pause').setAttribute('aria-label', 'Jeda');
  // A short countdown to find the note again.
  if (s.phase === 'play') { s.phase = 'count'; s.count = 2; s.lastCount = 0; }
}

// ---------- each frame ----------

function frame(now) {
  raf = requestAnimationFrame(frame);
  // ?debug lets a test speed the run up (a test run is never recorded).
  const dt = (lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0) * (DEBUG ? Number(window.__gvSpeed) || 1 : 1);
  lastTs = now;
  const s = session;
  if (!s || !renderer) return;
  const running = !s.paused && !dialogOpen() && !document.hidden && (s.phase === 'count' || s.phase === 'play');
  // What steers the bird: the voice (or, for ?debug=auto, the made-up singer). Nothing else.
  let input;
  s.voice = null;
  if (s.auto) input = s.auto(s.run);
  else {
    // The microphone taken away mid-run (a call, another app): stop and say so.
    if (running && !mic?.live) {
      pause();
      toast('Mikrofon terputus. Tekan Sambung untuk cuba lagi.');
    }
    const v = running && mic?.live ? mic.sample(dt) : null;
    if (v?.voiced && s.range) s.voice = { voiced: true, y: noteToY(v.midi, s.range), label: noteName(v.midi) };
    input = { voiced: Boolean(s.voice), target: s.voice?.y ?? s.run.y };
  }
  if (running && s.phase === 'count') {
    hover(s.run, dt, input);
    s.count -= dt;
    const n = Math.ceil(s.count);
    if (n !== s.lastCount && n > 0) {
      s.lastCount = n;
      const c = $('#gv-count');
      c.hidden = false;
      c.replaceChildren(h('span', null, String(n)));
      playSound('tick');
    }
    if (s.count <= 0) beginRun();
  } else if (running && s.phase === 'play') {
    handle(s, advance(s.run, dt, input));
    $('#gv-progress').style.transform = `scaleX(${Math.min(1, s.run.x / s.course.finish).toFixed(4)})`;
    if (s.hintLeft > 0 && (s.hintLeft -= dt) <= 0) showHint('');
  }
  renderer.draw({
    run: s.run, course: s.course, level: s.level, voice: s.auto ? { voiced: input.voiced, y: input.target } : s.voice, dt: running ? dt : 0,
    reduceMotion: reduceMotion(),
  });
}

function handle(s, events) {
  let hud = false;
  for (const ev of events) {
    if (session !== s) return;
    switch (ev.type) {
      case 'pass':
        playSound('pass');
        hud = true;
        break;
      case 'note': {
        const quiet = playSound('note', ev.rung);
        if (quiet) mic?.suppress(quiet);
        renderer.burst('note', ev.x, ev.y, ev.rung);
        bump('#gv-notes');
        hud = true;
        break;
      }
      case 'hit':
        playSound('hit');
        renderer.burst('hit', ev.x, ev.y);
        appsWargaHaptic('impact', 'medium');
        renderHud(true);
        if (ev.hearts > 0) toast(ev.hearts === 1 ? 'Awas! Tinggal satu nyawa.' : 'Aduh! Hilang satu nyawa.');
        break;
      case 'clear':
      case 'fail':
        renderHud();
        finish();
        return;
      default:
    }
  }
  if (hud) {
    renderHud();
    if (s.run.points !== s.shownPoints) { s.shownPoints = s.run.points; bump('#gv-points'); }
  }
}

// ---------- result ----------

function finish({ quit = false, navigate = true } = {}) {
  const s = session;
  if (!s || s.phase === 'over') return;
  s.phase = 'over';
  releaseMic();
  const r = s.run;
  const stars = quit ? 0 : starsFor(r);
  const points = Math.min(MAX_POINTS, r.points);
  const seconds = Math.min(86400, Math.max(1, Math.ceil(r.t)));
  const n = s.level.n;
  let opened = null, newBest = false;
  if (!s.daily && !s.test) {
    const p = progress();
    const prev = p.levels[n] ?? { stars: 0, best: 0 };
    newBest = points > prev.best && prev.best > 0;
    if (stars > 0 && !prev.stars && n < LEVELS.length) opened = levelByN(n + 1);
    p.levels[n] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, points) };
    storeSet(K.progress, p);
    if (opened) saveSettings({ level: opened.n });
  }
  lastResult = {
    cleared: r.cleared, quit, points, stars, daily: s.daily, date: s.date, n, name: s.level.name, stage: s.level.stage,
    gates: r.gates, gatesTotal: s.course.gates.length, notes: r.notes, notesTotal: s.course.notes.length, hearts: r.hearts,
    seconds, opened: opened ? { n: opened.n, name: opened.name } : null, newBest, test: s.test,
    submit: { status: s.test ? 'test' : 'pending' },
  };
  if (!s.test) {
    storeSet(K.live, null);
    const t = stats();
    t.played++;
    t.best = Math.max(t.best, points);
    storeSet(K.stats, t);
    if (s.daily) {
      storeSet(K.daily, { date: s.date, status: 'done', result: lastResult });
      recordProgress({ date: s.date, status: 'done', score: points });
    }
    submitResult(lastResult);
  }
  if (!quit) {
    playSound(r.cleared ? 'clear' : 'fail');
    appsWargaHaptic('notification', r.cleared ? 'success' : 'warning');
  }
  if (!navigate) return;
  setTimeout(() => {
    if (session === s && document.body.dataset.screen === 'game') {
      endSession();
      go('tamat', { replace: true });
    }
  }, r.cleared ? 900 : 1200);
}

function renderResult() {
  const r = lastResult;
  show('result');
  $('#res-title').textContent = r.cleared ? (r.n === LEVELS.length ? 'Anda Guru Vokal!' : 'Lulus!') : r.quit ? 'Larian Tamat' : 'Cuba Lagi';
  const st = STAGES.find((x) => x.id === r.stage);
  $('#res-level').textContent = r.daily ? `Cabaran Harian ${r.date} · ${st?.name ?? ''}` : `Level ${r.n} · ${r.name} · ${st?.name ?? ''}`;
  const stars = $('#res-stars');
  stars.replaceChildren(...[0, 1, 2].map((k) => star(k < r.stars)));
  stars.setAttribute('aria-label', `${r.stars} bintang`);
  if (r.stars) setTimeout(() => { for (let k = 0; k < r.stars; k++) setTimeout(() => playSound('star', k), k * 200); }, 150);
  $('#res-score').textContent = number(r.points);
  const dl = $('#res-stats');
  dl.replaceChildren();
  for (const [dt, dd] of [['Halangan', `${r.gates}/${r.gatesTotal}`], ['Not', `${r.notes}/${r.notesTotal}`], ['Nyawa', `${r.hearts}/${HEARTS}`]]) {
    const d = h('div');
    d.append(h('dt', null, dt), h('dd', null, dd));
    dl.append(d);
  }
  const note = $('#res-new');
  const msg = r.opened ? `Level ${r.opened.n} dibuka: ${r.opened.name}!`
    : r.cleared && r.n === LEVELS.length && !r.daily ? 'Semua 15 level lulus. Tahniah, Guru Vokal!'
      : r.newBest ? 'Markah terbaik baharu untuk level ini!' : '';
  note.textContent = msg;
  note.hidden = !msg;
  $('#res-next').hidden = !r.opened;
  if (r.opened) $('#res-next').textContent = `Level ${r.opened.n}: ${r.opened.name}`;
  $('#res-again').textContent = r.daily ? 'Main Level' : r.cleared ? 'Main Semula' : 'Cuba Lagi';
  renderSubmit();
}

function renderSubmit() {
  if (!lastResult || document.body.dataset.screen !== 'result') return;
  const r = lastResult, box = $('#res-submit');
  box.replaceChildren();
  box.className = 'res-submit';
  const st = r.submit.status;
  box.textContent = st === 'test' ? 'Mod ujian: markah tidak dihantar.'
    : st === 'saved' ? 'Cabaran Harian hari ini sudah dimainkan.'
      : st === 'dup' ? 'Cabaran Harian hari ini sudah direkodkan.'
        : st === 'offline' ? 'Papan markah belum dikonfigurasi. Markah disimpan dalam peranti ini sahaja.'
          : st === 'sending' || st === 'pending' ? 'Menghantar markah…'
            : st === 'done' ? 'Markah direkodkan.'
              : `Gagal menghantar: ${r.submit.message}`;
  if (st === 'done' || st === 'dup' || st === 'saved') box.classList.add('ok');
  if (st === 'error') {
    box.classList.add('err');
    const retry = h('button', 'btn btn-link', 'Cuba semula');
    retry.type = 'button';
    retry.addEventListener('click', () => submitResult(r));
    box.append(retry);
  }
}

async function submitResult(r) {
  if (r.sending || r.test) return;
  const profile = loadProfile();
  if (!profile || !lb.boardsConfigured()) { r.submit = { status: 'offline' }; renderSubmit(); return; }
  r.sending = true;
  r.submit = { status: 'sending' };
  renderSubmit();
  try {
    // Cabaran Harian goes with the daily mark and its own day, so the database takes only one a
    // player a day (game contract: arked_record's p_daily).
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

// ---------- leaderboard ----------

function openBoard() { show('board'); board.open(); } // shared/board.js: always opens on Hari Ini

// ---------- input ----------

/** Keys only start and pause: the bird is flown by voice alone. */
function onKey(e) {
  if (document.body.dataset.screen !== 'game' || !session || e.ctrlKey || e.metaKey || e.altKey) return;
  if (dialogOpen()) return;
  const s = session;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); return s.paused ? resume() : pause(); }
  if ((e.key === 'Enter' || e.key === ' ') && s.phase === 'intro') { e.preventDefault(); startPressed(); }
}

// ---------- wiring ----------

function init() {
  initFromArked();
  initAppsWarga();
  // Inside AppsWarga: which version and switches, for the microphone's messages.
  const loadHost = () => micHost().then((h) => { host = h; renderSettings(); });
  if (window.appswarga?.ready) loadHost();
  else window.addEventListener('appswargaReady', loadHost, { once: true });
  initProfile();
  initTouchButtons();
  for (const el of document.querySelectorAll('[data-icon]')) el.replaceChildren(icon(el.dataset.icon));
  const help = () => $('#dlg-help').showModal();
  $('#btn-help').addEventListener('click', help);
  $('#btn-pause-help').addEventListener('click', help);
  $('#help-close').addEventListener('click', () => $('#dlg-help').close());
  $('#btn-hub').addEventListener('click', backToArked);
  $('#btn-close-app').addEventListener('click', closeMiniApp);
  $('#btn-version').addEventListener('click', () => { $('#btn-version').disabled = true; toast('Memuat semula…'); hardReload(); });

  $('#set-range').addEventListener('click', () => openCalibration());
  $('#set-sound').addEventListener('click', () => { saveSettings({ sound: !settings().sound }); renderSettings(); unlockSound(); playSound('pass'); });
  $('#cal-rec-lo').addEventListener('click', () => startRecording('lo'));
  $('#cal-rec-hi').addEventListener('click', () => startRecording('hi'));
  for (const b of document.querySelectorAll('[data-preset]')) b.addEventListener('click', () => usePreset(b.dataset.preset));
  $('#cal-save').addEventListener('click', () => closeCalibration(true));
  $('#cal-cancel').addEventListener('click', () => closeCalibration(false));
  $('#cal-reset').addEventListener('click', resetRange);
  $('#dlg-cal').addEventListener('cancel', (e) => { e.preventDefault(); closeCalibration(false); });

  $('#btn-play').addEventListener('click', () => go('main'));
  $('#btn-daily').addEventListener('click', () => go('harian'));
  $('#btn-board').addEventListener('click', () => go('papan'));
  $('#btn-quit').addEventListener('click', () => (mustAsk() ? askLeave() : go('')));
  $('#btn-start').addEventListener('click', startPressed);
  $('#btn-cal-intro').addEventListener('click', () => openCalibration());
  $('#btn-pause').addEventListener('click', () => (session?.paused ? resume() : pause()));
  $('#btn-resume').addEventListener('click', resume);
  $('#leave-stay').addEventListener('click', () => $('#dlg-leave').close());
  $('#leave-go').addEventListener('click', confirmLeave);

  $('#res-home').addEventListener('click', () => go(''));
  $('#res-again').addEventListener('click', () => go('main', { replace: true }));
  $('#res-next').addEventListener('click', () => {
    if (lastResult?.opened) saveSettings({ level: lastResult.opened.n });
    go('main', { replace: true });
  });
  $('#res-board').addEventListener('click', () => go('papan'));
  $('#btn-board-back').addEventListener('click', () => go(''));

  document.addEventListener('keydown', onKey);

  // Away from the game (another app, another tab, AppsWarga in the background): pause, mic off.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    pause();
    if (cal) closeCalibration(false);
  });
  // AppsWarga leaving the front (it stops the page's microphone right after): pause. An AppsWarga
  // before 6 also sent this while its own microphone prompt was up: not then, or calibration
  // would close the moment it asks.
  window.addEventListener('appswargaDeactivated', () => {
    if (micOpening && (host.version ?? 0) < 6) return;
    pause();
    if (cal) closeCalibration(false);
  });
  window.addEventListener('blur', () => { if (!DEBUG) pause(); });
  window.addEventListener('hashchange', route);
  settleCutOff();
  if (!storeGet(K.seenHelp, false)) {
    storeSet(K.seenHelp, true);
    help();
  }
  route();
  requestAnimationFrame(() => notifyAppReady());
}

init();

