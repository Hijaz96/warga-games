// Huffaz Cilik: screens, the class (the teacher and their bubbles), the written rounds and their
// clock, results and the board. The rules are in rules.js, the questions in bank.js and the
// matching of Arabic in arabic.js (all pure, unit-tested); the oral test is in oral.js, what is
// kept on the phone in store.js and the small DOM helpers in ui.js. This file drives them.
import {
  GAME_ID, ROUND, LEVELS, LEVEL_NAME, SOON_S, partFor, pointsFor, timeLimit, summary, combo,
  gradeFor, isHafal, starsFor, dueToday, updateSurah, updateStreak, streakNow, judgeName,
  dailySeed, dailyLevel, dueCount, SKIP_PART, oralCovered, roundX, scopeKey, autoCap,
  weightOf, marksOf, isMeaning,
} from './rules.js';
import { makeRound, ORDER, surahOf, nameOf } from './bank.js';
import { BASMALAH } from './juz30.js';
import { NAMES } from './names.js';
import { words, tokenize, judgeWord, align } from './arabic.js';
import { LINES } from './lines.js';
import { createBubble } from './dialog.js';
import { guruSvg, rosette, stars, ICONS } from './art.js';
import { setMuted, setQuiet, unlockSound, play as playSound, voice, setAmbience, holdAmbience } from './sound.js';
import { playAyah, playAyat, stopAll, qariAvailable, onQari, preloadAyah, isBlocked } from './qari.js';
import { $, h, button, arabic, svgInto, toast, fmt, formatTime, line, ayahOf, wait } from './ui.js';
import { K, storeGet, storeSet, storeDel, settings, saveSetting, progress, stats, todaysDaily, roundsToday, countRound } from './store.js';
import { playedMs, snapshot, validSaved, resumeLeft, roundFrom } from './pause.js';
import { initOral, currentOral, pauseListening, renderOral, leaveOral, setOralMode, micPressed, helpWord, finishOral } from './oral.js';
import { icon } from '../../shared/icons.js';
import { randomSeed, todayKL } from '../../shared/rng.js';
import { initKeyboard } from '../../shared/keyboard.js';
import { initAppsWarga, appsWargaHaptic, appsWargaShare, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked, shareUrl } from '../../shared/arked-link.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import { gameKey, readShared, writeShared } from '../../shared/shared-store.js';
import * as lb from '../../shared/leaderboard.js';
import { createBoard } from '../../shared/board.js';
import { hardReload } from '../../shared/reload.js';
import { initTouchButtons } from '../../shared/touch-buttons.js';

const TITLE = 'Huffaz Cilik';
const PROGRESS_KEY = gameKey(GAME_ID);
const board = createBoard({ game: GAME_ID });
const SCREENS = ['home', 'map', 'surah', 'read', 'game', 'oral', 'result', 'board'];
/**
 * ?debug works only on this machine (as in Sudoku): it can answer for the player, so it is never
 * offered where the board counts, and a round played with it is not sent to the board.
 */
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.hostname.endsWith('.localhost');
const DEBUG = LOCAL && new URLSearchParams(location.search).has('debug');

// The meanings are loaded on their own: without the file (if its terms don't allow it) the game
// just leaves out the questions on meaning.
let MAKSUD = null;
const maksudReady = import('./terjemahan.js').then((m) => { MAKSUD = m.MAKSUD; }).catch(() => {});

let round = null; // the written round under way
let pendingRound = null; // a round asked for, started once the profile is there
let lastResult = null;

// ---------- the class: the teacher on the stage ----------

const stageEl = $('#stage');
let stage3d = null;
let stageLoading = null;

const teacher = {
  pose(name) { stage3d?.pose(name); },
  gesture(name) { stage3d?.gesture(name); },
  talk(on) {
    stage3d?.talk(on);
    $('#portrait').classList.toggle('talking', on);
  },
};

/** Puts the class into a screen's slot. */
function mountStage(screen) {
  const slot = $(`#screen-${screen} .hc-stage-slot`);
  if (slot && stageEl.parentElement !== slot) slot.append(stageEl);
  stage3d?.wake();
  loadStage();
}

/** The 3D class, loaded once something shows it; the drawn portrait stays if it can't run. */
function loadStage() {
  stageLoading ??= import('./muallim.js')
    .then((m) => {
      stage3d = m.createStage($('#stage-canvas'), { guru: settings().guru });
      stageEl.classList.add('three');
    })
    .catch((err) => {
      if (DEBUG) console.warn('3D class unavailable', err);
    });
  return stageLoading;
}

function setGuru(who) {
  guruNow = who;
  svgInto($('#portrait'), guruSvg(who));
  stage3d?.setGuru(who);
  for (const b of document.querySelectorAll('.hc-guru-btn')) b.setAttribute('aria-checked', String(b.dataset.guru === who));
}

function caption(text) {
  const c = $('#caption');
  c.hidden = !text;
  c.textContent = text ?? '';
}

let guruNow = settings().guru;
let voiceOn = settings().voice; // the Suara Guru switch (renderSound keeps it)

/** The teacher's murmur as their words are typed, never while the oral test's microphone listens. */
function murmur() {
  if (voiceOn && !currentOral()?.reciter?.running) voice(guruNow);
}

const talk = { onTalk: teacher.talk, onSyllable: murmur };
const bubbles = {
  home: createBubble($('#home-bubble'), talk),
  game: createBubble($('#game-bubble'), talk),
  oral: createBubble($('#oral-bubble'), talk),
  result: createBubble($('#res-bubble'), talk),
};

// The oral test (oral.js) happens in this class.
initOral({ show: (name) => show(name), mountStage: (name) => mountStage(name), caption, teacher, bubble: bubbles.oral });

// ---------- routing (as in the other games: no game entry is left under home) ----------

function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
  // The surroundings stay quiet on the oral test's screen: the microphone would hear them.
  holdAmbience('oral', name === 'oral');
  window.scrollTo(0, 0);
}

/**
 * Screens nest (home → map → a surah → reading it), so each pushed entry knows how deep it is;
 * going home steps back over all of them at once.
 */
function go(path, replace = false) {
  const target = `#/${path}`;
  const depth = history.state?.depth ?? (history.state?.up ? 1 : 0);
  if (!path) {
    if (depth > 0) return history.go(-depth);
    if (location.hash !== target) history.replaceState({ ...(history.state ?? {}), up: false, depth: 0 }, '', target);
    return route();
  }
  if (location.hash === target) return route();
  if (replace) history.replaceState({ ...(history.state ?? {}), up: true, depth: Math.max(1, depth) }, '', target);
  else history.pushState({ up: true, depth: depth + 1 }, '', target);
  route();
}

/** ‹ on a nested screen: one step back, or to `fallback` when opened straight from a link. */
function back(fallback = '') {
  if ((history.state?.depth ?? 0) > 0) history.back();
  else go(fallback, true);
}

function route() {
  const path = location.hash.replace(/^#\/?/, '');
  const [head, arg] = path.split('/');
  // Back while asked whether to end a paused round for a new one: neither, the question goes.
  if (head !== 'ujian' && $('#dlg-replace').open) {
    replacing = null;
    $('#dlg-replace').close();
  }
  if (head === 'ujian' || head === 'harian') {
    if (round) return show('game');
    const home = () => go('', true);
    if (head === 'harian') return withProfile(startDaily, { onCancel: home });
    if (pendingRound?.resume) {
      const saved = savedRound(false);
      return saved ? withProfile(() => resumeRound(saved), { onCancel: home }) : home();
    }
    if (pendingRound) return withProfile(() => startRound(pendingRound), { onCancel: home });
    return home();
  }
  // The phone's Back during a round: stay, and pause (Sambung, go on later, or end it).
  if (round && !round.finished && !round.leaving) {
    history.pushState({ up: true, depth: (history.state?.depth ?? 0) + 1 }, '', round.daily ? '#/harian' : '#/ujian');
    return openPause();
  }
  leaveRound();
  if (head !== 'lisan') leaveOral();
  if (head !== 'baca') stopReading();
  const no = Number(arg);
  if (head === 'peta') return renderMap();
  if (head === 'surah' && NAMES[no]) return renderSurah(no);
  if (head === 'baca' && NAMES[no]) return renderRead(no);
  if (head === 'lisan' && NAMES[no]) return renderOral(no);
  if (head === 'tamat' && lastResult) return renderResult();
  if (head === 'papan') return openBoard();
  renderHome();
}

// ---------- home ----------

function renderSound() {
  const { sound: on, ambience, voice: talk } = settings();
  $('#set-sound').setAttribute('aria-checked', String(on));
  $('#set-sound-hint').textContent = on ? 'Kesan bunyi' : 'Senyap';
  const vo = $('#set-voice');
  vo.setAttribute('aria-checked', String(talk));
  vo.setAttribute('aria-disabled', String(!on));
  $('#set-voice-hint').textContent = !on ? 'Hidupkan Bunyi dahulu' : talk ? 'Guru bergumam perlahan semasa bercakap' : 'Guru bercakap tanpa bunyi';
  voiceOn = talk;
  const amb = $('#set-ambience');
  amb.setAttribute('aria-checked', String(ambience));
  amb.setAttribute('aria-disabled', String(!on));
  $('#set-ambience-hint').textContent = !on ? 'Hidupkan Bunyi dahulu' : ambience ? 'Angin dan kicauan burung, perlahan' : 'Tiada bunyi latar';
  setMuted(!on);
  setAmbience(ambience);
}

const LEVEL_HINT = {
  mudah: 'Pilihan jawapan, lebih masa',
  sederhana: 'Susun, padan dan taip nama surah',
  mahir: 'Taip perkataan dan ayat dalam tulisan Arab',
};

function renderLevel() {
  const level = settings().level;
  for (const b of document.querySelectorAll('#level-seg button')) b.setAttribute('aria-checked', String(b.dataset.level === level));
  $('#level-hint').textContent = LEVEL_HINT[level];
}

let greeted = false;

function renderHome() {
  show('home');
  mountStage('home');
  caption(null);
  renderSound();
  renderLevel();
  setGuru(settings().guru);
  const today = todayKL();
  const p = progress();
  $('#daily-date').textContent = new Intl.DateTimeFormat('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
  const d = todaysDaily();
  const parkedDaily = d?.status === 'playing' ? savedRound(true) : null;
  if (parkedDaily) {
    $('#daily-status').textContent = `Dijeda pada soalan ${parkedDaily.answers.length + 1} / ${parkedDaily.questions.length} · ${fmt(parkedDaily.points)} mata. Sambung sebelum hari ini berakhir.`;
    $('#btn-daily').textContent = 'Sambung';
  } else if (d?.status === 'done') {
    $('#daily-status').textContent = `Selesai: ${d.result.grade?.name ?? ''} ${d.result.pct}% · ${fmt(d.result.points)} mata. Cabaran baharu esok!`;
    $('#btn-daily').textContent = 'Keputusan';
  } else {
    $('#daily-status').textContent = `${ROUND} soalan dari serata Juz 'Amma, tahap ${LEVEL_NAME[dailyLevel(today)]} hari ini. Sama untuk semua pemain, satu cubaan sehari.`;
    $('#btn-daily').textContent = 'Mula';
  }
  renderResumeCard();
  // What to revise today.
  const due = dueToday(p, today, ORDER);
  const list = $('#due-list');
  list.replaceChildren(...due.map((no) => {
    const chip = button(`hc-chip${p[no]?.last ? ' due' : ''}`, nameOf(no), () => go(`surah/${no}`));
    return chip;
  }));
  $('#btn-review').textContent = due.length > 1 ? `Uji ${due.length} Surah` : 'Uji Surah Ini';
  $('#btn-review').dataset.scope = due.join(',');
  const owed = dueCount(p, today, ORDER);
  $('#due-status').textContent = owed
    ? `${owed} surah perlu diulang hari ini.`
    : Object.keys(p).length ? 'Tiada surah perlu diulang hari ini. Cuba surah baharu:' : 'Mulakan dengan surah-surah pendek ini:';
  const streak = streakNow(storeGet(K.streak, null), today);
  $('#streak').hidden = !streak;
  $('#streak').replaceChildren(svgInto(h('span'), ICONS.flame), `${streak} hari`);
  const hafal = ORDER.filter((no) => isHafal(p[no])).length;
  $('#juz-fill').style.width = `${(hafal / ORDER.length) * 100}%`;
  $('#juz-status').textContent = `${hafal} / ${ORDER.length} surah dihafal`;
  renderJuzGrid(p, today);
  // The teacher says hello, once a visit.
  if (!greeted) {
    greeted = true;
    const fresh = !Object.keys(p).length;
    teacher.pose('wave');
    bubbles.home.say(line(fresh ? LINES.salamBaru : LINES.salam)).then(() => setTimeout(() => teacher.pose('idle'), 1200));
  } else teacher.pose('idle');
}

const MASTERY = { 0: 'belum', 1: 'mula', 2: 'jayyid', 3: 'jayyid-jiddan', 4: 'mumtaz', 5: 'hafal' };

/** A surah's step towards Hafal, 0–5: not started, started, then its written stars, then Hafal. */
function masteryOf(s) {
  if (!s?.last) return 0;
  if (isHafal(s)) return 5;
  return 1 + starsFor(s);
}

/** The whole juz at a glance: a square for each surah, coloured by how far it has come. */
function renderJuzGrid(p, today) {
  const cells = [...ORDER].sort((a, b) => a - b).map((no) => {
    const s = p[no];
    const m = masteryOf(s);
    const due = Boolean(s?.due && s.due <= today);
    const b = button(`hc-juzcell m${m}${due ? ' due' : ''}`, String(no), () => go(`surah/${no}`));
    b.title = nameOf(no);
    b.setAttribute('aria-label', `${nameOf(no)}: ${MASTERY[m]}${due ? ', perlu diulang' : ''}`);
    return b;
  });
  $('#juz-grid').replaceChildren(...cells);
}

/** Tells Arked Warga what was played (arked.game.huffaz-cilik): when, and today's Cabaran Harian. */
function recordProgress(daily) {
  const prev = readShared(PROGRESS_KEY);
  const keep = prev?.daily?.date === todayKL() ? prev.daily : null;
  writeShared(PROGRESS_KEY, { lastPlayedAt: Date.now(), daily: daily === undefined ? keep : daily });
}

// ---------- the map ----------

function renderMap() {
  show('map');
  const p = progress();
  const today = todayKL();
  const hafal = ORDER.filter((no) => isHafal(p[no])).length;
  $('#map-sub').textContent = `${hafal} / ${ORDER.length} dihafal`;
  const items = ORDER.map((no, i) => {
    const s = p[no];
    const li = h('li');
    li.style.setProperty('--x', String(Math.round(Math.sin(i * 0.85) * 26)));
    const node = button('hc-node', null, () => go(`surah/${no}`));
    node.classList.toggle('started', Boolean(s?.last));
    node.classList.toggle('hafal', isHafal(s));
    node.classList.toggle('due', Boolean(s?.due && s.due <= today));
    node.setAttribute('aria-label', `${nameOf(no)}${isHafal(s) ? ', dihafal' : ''}`);
    const disc = h('span', 'hc-node-disc');
    disc.append(arabic('span', surahOf(no).ar, 'hc-node-ar'));
    if (isHafal(s)) disc.append(svgInto(h('span', 'hc-node-crown'), ICONS.crown));
    const marks = h('span', 'hc-node-marks');
    marks.innerHTML = stars(starsFor(s));
    const mic = svgInto(h('span', `hc-node-mic${(s?.lisan ?? 0) >= 80 ? ' on' : ''}`), ICONS.mic);
    marks.append(mic);
    node.append(disc, h('span', 'hc-node-name', `${no}. ${nameOf(no)}`), marks);
    li.append(node);
    return li;
  });
  const path = h('li', 'hc-map-path');
  path.setAttribute('aria-hidden', 'true');
  $('#map').replaceChildren(path, ...items);
  // Open at the surah to work on next (the first not yet hafal from An-Nas), else the bottom.
  const next = [...ORDER].reverse().find((no) => !isHafal(p[no]));
  document.fonts?.ready.then(drawMapPath); // the labels' height can change once the fonts are in
  requestAnimationFrame(() => {
    drawMapPath();
    const at = next ? items[ORDER.indexOf(next)] : items[items.length - 1];
    at?.scrollIntoView({ block: 'center' });
  });
}

/** The dotted path, curving from under each node (its stars) to the top of the next one's disc. */
function drawMapPath() {
  const map = $('#map');
  const holder = map.querySelector('.hc-map-path');
  if (!holder || map.closest('[hidden]')) return;
  const box = map.getBoundingClientRect();
  const ends = [...map.querySelectorAll('.hc-node')].map((node) => {
    const disc = node.querySelector('.hc-node-disc').getBoundingClientRect();
    const marks = node.querySelector('.hc-node-marks').getBoundingClientRect();
    const x = Math.round(disc.left + disc.width / 2 - box.left);
    return { x, top: Math.round(disc.top - box.top), bottom: Math.round(marks.bottom - box.top) };
  });
  if (ends.length < 2) return;
  let d = '';
  for (let i = 1; i < ends.length; i++) {
    const a = ends[i - 1];
    const b = ends[i];
    const mid = (a.bottom + b.top) / 2;
    d += `M${a.x} ${a.bottom + 4} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.top - 4} `;
  }
  holder.innerHTML = `<svg viewBox="0 0 ${Math.round(box.width)} ${Math.round(box.height)}" preserveAspectRatio="none"><path d="${d}"/></svg>`;
}

// ---------- a surah's card ----------

function renderSurah(no) {
  show('surah');
  const s = surahOf(no);
  const n = NAMES[no];
  const p = progress()[no];
  $('#surah-title').textContent = `Surah ${n.ms}`;
  $('#surah-sub').textContent = `Surah ke-${no} · ${s.type} · ${s.ayat.length} ayat`;
  $('#surah-ar').textContent = s.ar;
  $('#surah-name').textContent = n.ms;
  $('#surah-meaning').textContent = `"${n.maksud}"`;
  const mark = (pct) => (pct ? `${pct}% · ${gradeFor(pct).name}` : '–');
  $('#surah-tulis').textContent = mark(p?.tulis);
  // The oral mark is the whole surah's once every ayah is recited; until then, how far it has gone.
  const covered = oralCovered(p);
  $('#surah-lisan').textContent = p?.lisan ? mark(p.lisan) : covered ? `${covered}/${s.ayat.length} ayat` : '–';
  $('#surah-due').textContent = !p?.due ? 'Belum' : p.due <= todayKL() ? 'Hari ini' : new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'short' }).format(new Date(`${p.due}T00:00:00`));
  const hafal = $('#surah-hafal');
  hafal.hidden = !isHafal(p);
  hafal.replaceChildren(svgInto(h('span'), ICONS.crown), 'Dihafal');
  $('#surah-write-hint').textContent = `${ROUND} soalan · ${LEVEL_NAME[settings().level]}`;
  $('#surah-read').onclick = () => go(`baca/${no}`);
  $('#surah-write').onclick = () => askRound({ scope: [no], title: `Surah ${n.ms}` });
  $('#surah-oral').onclick = () => go(`lisan/${no}`);
}

// ---------- reading and listening ----------

let reading = null;

function renderRead(no) {
  show('read');
  const s = surahOf(no);
  reading = { no, playing: false };
  $('#read-title').textContent = `Surah ${nameOf(no)}`;
  const on = settings().meaning;
  $('#read-meaning').setAttribute('aria-checked', String(on));
  $('#read-meaning').parentElement.hidden = !MAKSUD;
  const box = $('#read-text');
  const blocks = s.ayat.map(([u], i) => {
    const b = button('hc-ayah-block');
    b.dataset.a = String(i + 1);
    const ar = arabic('span', `${u} `);
    ar.insertAdjacentHTML('beforeend', rosette(i + 1));
    b.append(ar);
    if (on && MAKSUD?.[no]) b.append(h('span', 'hc-ayah-meaning', MAKSUD[no][i]));
    b.addEventListener('click', () => listenTo(no, i + 1));
    return b;
  });
  box.replaceChildren(arabic('p', BASMALAH[0], 'hc-basmalah'), ...blocks);
  renderReadButton();
  $('#read-sub').textContent = qariAvailable() ? 'Ketik ayat untuk dengar' : 'Bacaan qari perlukan internet';
}

function renderReadButton() {
  const b = $('#read-play');
  b.hidden = !qariAvailable();
  b.innerHTML = reading?.playing ? ICONS.stop : ICONS.play;
  b.setAttribute('aria-label', reading?.playing ? 'Berhenti' : 'Dengar semua');
}

function markPlaying(a) {
  for (const b of document.querySelectorAll('#read-text .hc-ayah-block')) b.classList.toggle('playing', Number(b.dataset.a) === a);
  if (a) document.querySelector(`#read-text .hc-ayah-block[data-a="${a}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

async function listenTo(no, a) {
  if (!qariAvailable()) return toast('Bacaan qari perlukan internet.');
  stopAll();
  markPlaying(a);
  try {
    await playAyah(no, a);
  } catch {
    toast('Tidak dapat memainkan bacaan.');
  }
  markPlaying(null);
}

async function playAll() {
  const rd = reading;
  if (!rd) return;
  if (rd.playing) {
    // Stop the audio only: the surah stays open, so the button can play it again.
    rd.playing = false;
    rd.run = null;
    stopAll();
    markPlaying(null);
    return renderReadButton();
  }
  const run = {};
  rd.run = run;
  rd.playing = true;
  renderReadButton();
  const s = surahOf(rd.no);
  try {
    await playAyat(rd.no, s.ayat.map((_, i) => i + 1), { withBasmalah: true, onAyah: (a) => { if (rd.run === run) markPlaying(a); } });
  } catch {
    if (rd.run === run) toast('Tidak dapat memainkan bacaan.');
  }
  // A later press (stop, then play again) owns the button now.
  if (reading !== rd || rd.run !== run) return;
  rd.playing = false;
  rd.run = null;
  markPlaying(null);
  renderReadButton();
}

function stopReading() {
  if (!reading) return;
  stopAll();
  reading.playing = false;
  reading = null;
}

// ---------- the written round ----------

/** Asks for a round (from a button): it starts once the route is there, with a profile. */
function askRound({ scope, title, level = settings().level, review = false }) {
  pendingRound = { scope, title, level, review, daily: false };
  go('ujian');
}

async function startDaily() {
  const d = todaysDaily();
  if (d?.status === 'done') {
    // Kept on the phone isn't on the board: send it again until the board has taken it.
    lastResult = { ...d.result, submit: { status: d.sent ? 'saved' : 'pending' } };
    if (!d.sent) submitResult(lastResult);
    return go('tamat', true);
  }
  const parked = d?.status === 'playing' ? savedRound(true) : null;
  if (parked) return resumeRound(parked);
  await maksudReady;
  const date = todayKL();
  // The same for everyone: every surah, the day's level, the meanings in, the listening out.
  startRound({ scope: [], title: 'Cabaran Harian', level: dailyLevel(date), daily: true, date, seed: dailySeed(date), online: false });
}

function startRound(opts) {
  const { scope, title, level, review = false, daily = false, date = null, seed = randomSeed(), online = qariAvailable(), replace = false } = opts;
  pendingRound = null;
  // One written round can wait at a time: a new one ends the one put aside (its points recorded),
  // once the player says so.
  if (!daily) {
    const saved = savedRound(false);
    if (saved && !replace) return askReplace(opts, saved);
    endSaved({ show: false });
  }
  unlockSound();
  const questions = makeRound({ seed, level, scope, maksud: MAKSUD, online });
  // The round's multiplier: the whole Juz and Ulang Kaji more, the same surah(s) a third time today less.
  const playedToday = roundsToday()[scopeKey(scope)] ?? 0;
  round = {
    questions, answers: [], i: -1, level, scope, title, daily, date, review, playedToday,
    x: roundX({ scope, daily, review, playedToday }),
    points: 0, streak: 0, bestStreak: 0, started: performance.now(), pausedMs: 0, pausedAt: 0,
    phase: 'intro', clock: null, finished: false, leaving: false,
  };
  if (daily) {
    recordProgress({ date, status: 'playing' });
    saveDaily();
  } else recordProgress();
  show('game');
  mountStage('game');
  $('#game-title').textContent = title;
  $('#qcard').replaceChildren();
  $('#answers').replaceChildren();
  setFoot(null);
  renderClock(1, null);
  renderSub();
  renderCombo();
  caption(daily ? 'Cabaran Harian' : LEVEL_NAME[level]);
  teacher.pose('idle');
  const intro = daily ? LINES.mulaHarian : scope.length === 1 ? LINES.mulaSurah : LINES.mulaJuz;
  playSound('go');
  const r = round;
  bubbles.game.say(line(intro, { surah: scope.length === 1 ? nameOf(scope[0]) : '' }))
    .then(() => wait(700))
    .then(() => { if (round === r) ask(0); });
}

function renderSub() {
  if (!round) return;
  const n = Math.min(round.i + 1, round.questions.length);
  $('#game-sub').textContent = `Soalan ${Math.max(1, n)} / ${round.questions.length} · ${fmt(round.points)} mata`;
}

function renderCombo(bump = false) {
  const c = $('#combo');
  const s = round?.streak ?? 0;
  c.hidden = s < 3;
  c.textContent = `${s} berturut ×${combo(s)}`;
  if (bump && s >= 3) {
    c.classList.remove('bump');
    void c.offsetWidth;
    c.classList.add('bump');
  }
}

function setFoot(which, label) {
  // Langkau stays while the question is open; Seterusnya takes its place after.
  $('#btn-skip').hidden = which === 'next';
  $('#btn-check').hidden = which !== 'check';
  $('#btn-next').hidden = which !== 'next';
  if (which === 'next') $('#btn-next').textContent = label ?? 'Seterusnya';
}

/**
 * Shows question `i`: the teacher asks, then the answers open and the clock starts. `resume`:
 * the question was open when the round was put aside ({ left, wrong }), so it comes back with the
 * time it had left, no time bonus, and Mudah's first wrong try still spent.
 */
function ask(i, resume = null) {
  const r = round;
  if (!r || r.finished) return;
  r.i = i;
  const q = r.questions[i];
  r.phase = 'ask'; // while the question is drawn; 'answer' once it shows
  r.tries = 0;
  r.firstWrong = null;
  r.limit = timeLimit(q, r.level);
  r.clock = { left: r.limit, running: false, warned: false, lastTick: 0 };
  if (resume) Object.assign(r.clock, { left: resumeLeft(r.limit, resume.left), away: true, toldAway: true });
  renderSub();
  renderClock(r.clock.left / r.limit, r.clock.left);
  caption(`Soalan ${i + 1} / ${r.questions.length}`);
  setFoot(null);
  renderQuestion(q);
  if (resume?.wrong != null && q.input === 'choice') {
    const b = $(`#answers .hc-opt[data-i="${resume.wrong}"]`);
    if (b) {
      b.classList.add('wrong', 'locked');
      r.tries = 1;
      r.firstWrong = resume.wrong;
    }
  }
  // The answers open at once: no waiting for the teacher. The clock starts once they have asked,
  // so an answer before that keeps all its time (and its whole time bonus).
  r.phase = 'answer';
  enableAnswers(true);
  teacher.pose('point');
  const prompt = line(LINES.ask[q.type] ?? [q.ask], { surah: nameOf(q.surah) });
  bubbles.game.say(prompt).then(() => {
    // Already answered (or left) while the teacher spoke: no clock, and no ayah to play.
    if (round !== r || r.i !== i || r.phase !== 'answer') return;
    startClock();
    setTimeout(() => { if (round === r && r.i === i && r.phase === 'answer') teacher.pose('idle'); }, 1500);
    if (q.show?.audio) playQuestionAudio(q);
    // Fetch the next question's ayah meanwhile, so it starts at once.
    const nq = r.questions[i + 1];
    if (nq?.show?.audio) preloadAyah(...nq.show.ayah);
  });
  // The first question's ayah: fetched while the teacher asks.
  if (q.show?.audio) preloadAyah(...q.show.ayah);
}

// ---------- the question card and its answers ----------

function ayahLine(no, a, { blank = null, hide = false } = {}) {
  const [u] = ayahOf(no, a);
  const p = arabic('p', '', 'hc-q-ayah');
  if (hide) {
    const dots = h('span', 'hc-hidden-ayah');
    dots.append(...words(u).map(() => h('i')));
    p.append(dots);
    return p;
  }
  words(u).forEach((w, i) => {
    if (i === blank) {
      const b = h('span', 'hc-blank', ' ');
      b.id = 'blank';
      p.append(b, ' ');
    } else p.append(`${w} `);
  });
  p.insertAdjacentHTML('beforeend', rosette(a));
  return p;
}

/**
 * Which surah and ayah a question is on, for the label at the top of its card: the ayah shown on
 * the card, else the one asked (Tulis Ayat 1); no ayah for Bilangan Ayat. Teka Surah's surah is
 * its answer, so it shows as '?' until answered. None for questions over several surahs (Urutan
 * Surah, Suai Padan by names, or by meanings from more than one surah).
 */
function whereOf(q) {
  if (!q.surah || q.type === 'urutan') return null;
  if (q.type === 'padan') return { no: q.surah }; // only one surah's ayat (else no surah)
  const a = q.show?.ayah?.[1] ?? (q.type === 'bilangan' ? null : q.ayah);
  // Teka Surah: an ayah's number can narrow down its surah too (only two have a 40th), so both wait.
  const hidden = q.type === 'teka';
  return { no: q.surah, ayah: hidden ? null : a, cut: q.show?.cut, hidden };
}

function whereLabel({ no, ayah, cut, hidden }) {
  const box = h('div', `hc-q-where${hidden ? ' hidden' : ''}`);
  box.id = 'q-where';
  const ms = h('span', 'hc-q-where-ms');
  ms.append(h('b', null, hidden ? 'Surah ?' : `Surah ${nameOf(no)}`));
  if (ayah) ms.append(` · Ayat ${ayah}${cut ? ' (sebahagian)' : ''}`);
  box.append(ms);
  if (!hidden) box.append(arabic('span', `سورة ${surahOf(no).ar}`, 'hc-q-where-ar'));
  return box;
}

function renderQuestion(q) {
  const card = $('#qcard');
  card.classList.remove('in');
  void card.offsetWidth;
  card.classList.add('in');
  const parts = [h('p', 'hc-q-ask', q.ask)];
  if (q.show?.ayah) {
    const [no, a] = q.show.ayah;
    parts.push(ayahLine(no, a, { blank: q.show.blank ?? null, hide: q.show.hide }));
    if (q.show.audio) {
      const lb = button('hc-listen', null, () => playQuestionAudio(q));
      lb.id = 'q-listen';
      lb.append(svgInto(h('span'), ICONS.speaker), 'Dengar ayat');
      parts.push(lb);
    }
  }
  // Questions on meaning (tafsir) are worth more: say so on the card.
  if (isMeaning(q)) parts.unshift(h('p', 'hc-q-worth', `Soalan maksud · ${marksOf(q)} markah`));
  const where = whereOf(q);
  if (where) parts.unshift(whereLabel(where));
  card.replaceChildren(...parts);
  const box = $('#answers');
  box.replaceChildren();
  $('#screen-game').classList.remove('typing');
  hideKeyboard();
  if (q.input === 'choice') renderChoices(q, box);
  else if (q.input === 'order') renderOrder(q, box);
  else if (q.input === 'match') renderMatch(q, box);
  else if (q.input === 'type') renderType(q, box);
  $('#work').scrollTop = 0;
}

function enableAnswers(on) {
  for (const b of document.querySelectorAll('#answers button')) b.disabled = !on || b.classList.contains('locked');
  const input = $('#answers input');
  if (input) input.disabled = !on;
  for (const k of document.querySelectorAll('#keyboard button')) k.disabled = !on;
  $('#btn-check').disabled = !on;
  $('#btn-skip').disabled = !on;
}

async function playQuestionAudio(q) {
  const [no, a] = q.show.ayah;
  const b = $('#q-listen');
  b?.classList.add('on');
  setQuiet(true);
  let blocked = false;
  try {
    await playAyah(no, a);
  } catch (err) {
    blocked = isBlocked(err);
    // The browser wants a tap before any sound: point at the button rather than call it broken.
    if (round?.questions[round.i] === q) toast(blocked ? 'Ketik Dengar ayat untuk mendengar bacaan.' : 'Bacaan tidak dapat dimainkan. Cuba ketik Dengar.');
  }
  setQuiet(false);
  b?.classList.remove('on');
  b?.classList.toggle('nudge', blocked);
}

// Choices.
function renderChoices(q, box) {
  const keys = 'ABCD';
  q.options.forEach((o, i) => {
    const b = button('hc-opt');
    b.dataset.i = String(i);
    b.append(h('span', 'hc-opt-key', keys[i] ?? String(i + 1)));
    b.append(o.ar ? arabic('span', o.text) : h('span', null, o.text));
    b.addEventListener('click', () => choose(i));
    box.append(b);
  });
}

function choose(i) {
  const r = round;
  if (r?.phase !== 'answer') return;
  const q = r.questions[r.i];
  const b = $(`#answers .hc-opt[data-i="${i}"]`);
  if (!b || b.disabled) return;
  playSound('tap');
  const right = i === q.answer;
  if (!right && r.level === 'mudah' && r.tries === 0) {
    // Mudah: one more try, for half.
    r.tries = 1;
    r.firstWrong = i;
    b.classList.add('wrong', 'shake', 'locked');
    b.disabled = true;
    playSound('wrong');
    appsWargaHaptic('notification', 'warning');
    teacher.gesture('shake');
    bubbles.game.say(line(LINES.cubaLagi));
    return;
  }
  for (const o of document.querySelectorAll('#answers .hc-opt')) {
    o.disabled = true;
    const k = Number(o.dataset.i);
    if (k === q.answer) o.classList.add('right');
    else if (k === i) o.classList.add('wrong', 'shake');
    else o.classList.add('dim');
  }
  finishQuestion({ kind: 'choice', right, tries: r.tries + 1, at: b });
}

// Tiles in order (words of an ayah, letters of a word, surah names).
function renderOrder(q, box) {
  const ar = q.tiles.some((t) => t.ar);
  const slots = h('div', `hc-slots${ar ? ' ar' : ''}`);
  slots.id = 'slots';
  const pool = h('div', `hc-pool${ar ? ' ar' : ''}`);
  q.tiles.forEach((t, i) => {
    const b = button(`hc-tile${t.ar ? ' ar' : ''}`, t.text, () => placeTile(i));
    b.dataset.i = String(i);
    pool.append(b);
  });
  box.append(slots, pool);
  round.placed = [];
}

function placeTile(i) {
  const r = round;
  if (r?.phase !== 'answer' || r.placed.includes(i)) return;
  const q = r.questions[r.i];
  playSound('tap');
  r.placed.push(i);
  const src = $(`#answers .hc-pool [data-i="${i}"]`);
  src.classList.add('used');
  const t = q.tiles[i];
  const b = button(`hc-tile placed${t.ar ? ' ar' : ''}`, t.text, () => unplaceTile(i));
  b.dataset.i = String(i);
  $('#slots').append(b);
  setFoot(r.placed.length === q.tiles.length ? 'check' : null);
}

function unplaceTile(i) {
  const r = round;
  if (r?.phase !== 'answer') return;
  r.placed = r.placed.filter((k) => k !== i);
  $(`#slots [data-i="${i}"]`)?.remove();
  $(`#answers .hc-pool [data-i="${i}"]`)?.classList.remove('used');
  setFoot(null);
}

/** `end`: 'timeout' or 'skip' when the question ends without the player's own answer. */
function checkOrder(end = null) {
  const r = round;
  const q = r.questions[r.i];
  const given = r.placed.map((i) => q.tiles[i].text);
  let right = 0;
  [...$('#slots').children].forEach((el, k) => {
    const ok = given[k] === q.answer[k];
    if (ok) right++;
    el.classList.add(ok ? 'right' : 'wrong');
    el.disabled = true;
  });
  for (const b of document.querySelectorAll('#answers .hc-pool button')) b.disabled = true;
  if (right < q.answer.length) {
    const ar = q.tiles.some((t) => t.ar);
    const sol = h('p', 'hc-solution', 'Susunan yang betul:');
    sol.append(ar ? arabic('span', q.answer.join(q.type === 'isi' ? '' : ' ')) : h('b', null, ` ${q.answer.join(' → ')}`));
    $('#answers').append(sol);
  }
  finishQuestion({ kind: 'share', right, total: q.answer.length, ...ended(end), at: $('#slots') });
}

// Pairs to match.
function renderMatch(q, box) {
  const wrap = h('div', 'hc-match');
  const left = h('div', 'hc-match-col');
  const right = h('div', 'hc-match-col');
  q.left.forEach((t, i) => {
    const b = button(`hc-match-item${t.ar ? ' ar' : ''}`, t.text, () => pickMatch('L', i));
    b.dataset.side = 'L';
    b.dataset.i = String(i);
    // One grid for both columns (.hc-match-col is display: contents): a row is as tall as its taller item.
    b.style.gridArea = `${i + 1} / 1`;
    left.append(b);
  });
  q.right.forEach((t, i) => {
    const b = button(`hc-match-item${t.ar ? ' ar' : ''}`, t.text, () => pickMatch('R', i));
    b.dataset.side = 'R';
    b.dataset.i = String(i);
    b.style.gridArea = `${i + 1} / 2`;
    right.append(b);
  });
  wrap.append(left, right);
  box.append(wrap);
  round.pairs = new Map(); // left -> right
  round.picked = null;
}

const PAIR_COLOURS = ['var(--hc-pair-1)', 'var(--hc-pair-2)', 'var(--hc-pair-3)', 'var(--hc-pair-4)'];

function renderPairs() {
  const r = round;
  const leftToN = new Map([...r.pairs.keys()].map((l, n) => [l, n]));
  for (const el of document.querySelectorAll('#answers .hc-match-item')) {
    const i = Number(el.dataset.i);
    let n = null;
    if (el.dataset.side === 'L' && r.pairs.has(i)) n = leftToN.get(i);
    if (el.dataset.side === 'R') for (const [l, rr] of r.pairs) if (rr === i) n = leftToN.get(l);
    if (n == null) {
      delete el.dataset.pair;
      el.style.removeProperty('--pair');
    } else {
      el.dataset.pair = String(n + 1);
      el.style.setProperty('--pair', PAIR_COLOURS[n % PAIR_COLOURS.length]);
    }
    el.classList.toggle('picked', r.picked?.side === el.dataset.side && r.picked?.i === i);
  }
}

function pickMatch(side, i) {
  const r = round;
  if (r?.phase !== 'answer') return;
  playSound('tap');
  // Tapping one already paired undoes its pair.
  const pairedLeft = side === 'L' ? (r.pairs.has(i) ? i : null) : [...r.pairs].find(([, rr]) => rr === i)?.[0] ?? null;
  if (pairedLeft != null && !(r.picked && r.picked.side !== side)) {
    r.pairs.delete(pairedLeft);
    r.picked = null;
    renderPairs();
    setFoot(null);
    return;
  }
  if (!r.picked || r.picked.side === side) {
    r.picked = { side, i };
  } else {
    const l = side === 'L' ? i : r.picked.i;
    const rr = side === 'R' ? i : r.picked.i;
    for (const [k, v] of [...r.pairs]) if (k === l || v === rr) r.pairs.delete(k);
    r.pairs.set(l, rr);
    r.picked = null;
  }
  renderPairs();
  setFoot(r.pairs.size === r.questions[r.i].left.length ? 'check' : null);
}

function checkMatch(end = null) {
  const r = round;
  const q = r.questions[r.i];
  let right = 0;
  for (const [l, rr] of r.pairs) {
    const ok = q.pairs[l] === rr;
    if (ok) right++;
    $(`#answers .hc-match-item[data-side="L"][data-i="${l}"]`).classList.add(ok ? 'right' : 'wrong');
  }
  // Show the right pairs: renumber by the answer.
  r.pairs = new Map(q.pairs.map((rr, l) => [l, rr]));
  renderPairs();
  for (const b of document.querySelectorAll('#answers .hc-match-item')) b.disabled = true;
  finishQuestion({ kind: 'share', right, total: q.left.length, ...ended(end), at: $('#answers') });
}

// Typing: Arabic (a word, or a whole ayah), a surah's name in Rumi, or a number.
// Laid out as Arked Warga's other keyboards (Duga Kata, Teka Negara): the last row starts with
// the wide action key in the game's colour (SEMAK, as Duga Kata's TEKA) and ends with Padam.
// '+' is Semak, '<' Padam, '_' the space (Arabic only: Tulis Ayat types a whole ayah). Rumi has
// the hyphen and the apostrophe of names like Al-Lail and Al-'Asr, and capitals of its own
// (autoCap): a phone's keyboard isn't there to give them in AppsWarga.
const KB = {
  ar: ['ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ئءؤرىةوزظدذ', '+أإآ_<'],
  latin: ['qwertyuiop', "asdfghjkl'", '+zxcvbnm-<'],
  digits: ['123', '456', '789', '+0<'],
};
let kbReady = false;

function keyButton(k, script) {
  if (k === '+') {
    const go = button('key key-wide key-enter', 'SEMAK');
    go.dataset.key = 'go';
    return go;
  }
  if (k === '<') {
    const back = button('key key-wide');
    back.dataset.key = 'back';
    back.dataset.repeat = ''; // held down, it keeps deleting
    back.setAttribute('aria-label', 'Padam');
    back.innerHTML = ICONS.back;
    return back;
  }
  if (k === '_') {
    const space = button('key key-space');
    space.dataset.key = ' ';
    space.setAttribute('aria-label', 'Jarak');
    space.innerHTML = ICONS.space;
    return space;
  }
  // Rumi letters show in capitals, as on Duga Kata's keys; they type as a name is written (autoCap).
  const b = button(`key${script === 'latin' && !/[a-z]/.test(k) ? ' key-mark' : ''}`, script === 'latin' ? k.toUpperCase() : k);
  b.dataset.key = k;
  if (k === '-') b.setAttribute('aria-label', 'Sempang');
  if (k === "'") b.setAttribute('aria-label', 'Koma atas');
  return b;
}

function buildKeyboard(script) {
  const kb = $('#keyboard');
  // kb-native is the kit's keyboard look (initKeyboard adds it once): keep it.
  kb.className = `hc-kb kb-native ${script}`;
  const rows = KB[script].map((keys) => {
    const row = h('div', 'kb-row');
    for (const k of keys) row.append(keyButton(k, script));
    return row;
  });
  kb.replaceChildren(...rows);
  if (!kbReady) {
    kbReady = true;
    initKeyboard(kb, (b) => typeKey(b.dataset.key));
  }
  kb.hidden = false;
  $('#screen-game').classList.add('typing');
}

function hideKeyboard() {
  $('#keyboard').hidden = true;
  $('#screen-game').classList.remove('typing');
}

function renderType(q, box) {
  const wrap = h('div', 'hc-type');
  const input = h('input');
  input.id = 'answer';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'off');
  input.enterKeyHint = 'go';
  if (q.script === 'ar') {
    input.classList.add('ar');
    input.lang = 'ar';
    input.dir = 'rtl';
    input.placeholder = q.judge === 'ayah' ? 'Taip ayat' : 'Taip perkataan';
  } else if (q.script === 'digits') {
    input.inputMode = 'numeric';
    input.placeholder = 'Bilangan ayat';
  } else input.placeholder = 'Nama surah (cth. Al-Fil)';
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      checkTyped();
    }
  });
  wrap.append(input);
  box.append(wrap);
  // Arabic always gets the game's keyboard (few have an Arabic one); the others on a phone.
  const touch = matchMedia('(pointer: coarse)').matches;
  if (q.script === 'ar' || touch) {
    input.readOnly = true;
    input.inputMode = 'none';
    buildKeyboard(q.script);
  } else {
    hideKeyboard();
    input.focus({ preventScroll: true }); // a physical keyboard: type straight away
  }
  setFoot('check');
}

function typeKey(k) {
  const r = round;
  if (r?.phase !== 'answer') return;
  const input = $('#answer');
  if (!input) return;
  if (k === 'go') return checkTyped();
  if (k === 'back') input.value = input.value.slice(0, -1);
  else if (k === ' ') { if (input.value && !input.value.endsWith(' ')) input.value += ' '; }
  else input.value += r.questions[r.i]?.script === 'latin' ? autoCap(input.value, k.toLowerCase()) : k;
}

function checkTyped(end = null) {
  const r = round;
  if (!r || (r.phase !== 'answer' && !end)) return;
  const q = r.questions[r.i];
  const input = $('#answer');
  const value = input?.value.trim() ?? '';
  if (!value && !end) {
    toast('Taip jawapan dahulu.');
    return;
  }
  input.disabled = true;
  hideKeyboard();
  const card = $('#qcard');
  if (q.judge === 'ayah') {
    const exp = tokenize(q.words.join(' '));
    const st = align(exp, tokenize(value)).status;
    const right = st.filter((s) => s === 'ok').length;
    const shown = h('div', 'hc-typed-words');
    words(ayahOf(q.surah, q.ayah)[0]).forEach((w, i) => shown.append(h('span', st[i] === 'ok' ? 'ok' : 'miss', w)));
    $('#answers').append(shown);
    return finishQuestion({ kind: 'share', right, total: exp.length, ...ended(end), at: input });
  }
  let verdict;
  if (q.judge === 'word') verdict = judgeWord(q.answers, value);
  else if (q.judge === 'name') verdict = judgeName(q.surah, value);
  else verdict = value === q.answers[0] ? 'right' : 'wrong';
  input.classList.add(verdict);
  const blank = card.querySelector('#blank');
  if (blank && q.reveal?.word) {
    blank.textContent = q.reveal.word;
    blank.classList.add(verdict === 'wrong' ? 'wrong' : 'right');
  }
  finishQuestion({ kind: 'word', verdict, ...ended(end), at: input });
}

// ---------- the clock ----------

let clockTimer = 0;

function startClock() {
  const r = round;
  r.clock.running = true;
  r.clock.last = performance.now();
  clearInterval(clockTimer);
  clockTimer = setInterval(tickClock, 200);
}

function stopClock() {
  clearInterval(clockTimer);
  clockTimer = 0;
  if (round?.clock) round.clock.running = false;
  $('#clock').classList.add('stopped');
}

/** The page going out of sight or coming back: the clock counts on from now, not from before. */
function resetClockBase() {
  if (round?.clock?.running) round.clock.last = performance.now();
}

/** The clock stands still while a dialog is open or the page is out of sight. */
const clockHeld = () => document.hidden || Boolean(document.querySelector('dialog[open]'));

/**
 * The player left the game (another app, another tab) while a question was open. The clock stood
 * still, so the time it took isn't charged, but the answer could have been looked up meanwhile:
 * that question earns no time bonus.
 */
function leftQuestion() {
  const r = round;
  if (r?.phase !== 'answer' || !r.clock || r.clock.away) return;
  r.clock.away = true;
  r.clock.toldAway = false;
}

/** The page out of sight mid-round: keep the round (the phone may close the app) and pause it. */
function awayFromRound() {
  const r = round;
  if (!r || r.finished || r.leaving || r.away) return;
  r.away = true;
  if (!r.pausedAt) r.pausedAt = performance.now();
  parkRound();
}

function backToQuestion() {
  const r = round;
  if (r?.phase !== 'answer' || !r.clock?.away || r.clock.toldAway) return;
  r.clock.toldAway = true;
  toast('Anda keluar semasa soalan dibuka: tiada bonus masa untuk soalan ini.');
}

function tickClock() {
  const r = round;
  if (!r?.clock?.running) return;
  const now = performance.now();
  // The tick runs every 0.2 s; a longer gap is a phone that suspended the page (in the background,
  // or the AppsWarga app put away): that time is never charged to the question.
  const dt = Math.min((now - r.clock.last) / 1000, 0.5);
  r.clock.last = now;
  if (clockHeld()) return;
  if (r.clock.away && !r.clock.toldAway) backToQuestion();
  r.clock.left =Math.max(0, r.clock.left - dt);
  renderClock(r.clock.left / r.limit, r.clock.left);
  const whole = Math.ceil(r.clock.left);
  if (r.clock.left <= SOON_S && r.clock.left > 0) {
    if (!r.clock.warned) {
      r.clock.warned = true;
      teacher.pose('think');
      bubbles.game.say(line(LINES.cepat));
    }
    if (whole !== r.clock.lastTick) {
      r.clock.lastTick = whole;
      playSound('tick');
    }
  }
  if (r.clock.left <= 0) timeUp();
}

function renderClock(frac, left) {
  const c = $('#clock');
  c.classList.remove('stopped');
  $('#clock-ring').style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, frac)) * 100);
  $('#clock-text').textContent = left == null ? '–' : String(Math.ceil(left));
  c.classList.toggle('soon', left != null && left <= SOON_S * 2 && left > SOON_S);
  c.classList.toggle('late', left != null && left <= SOON_S);
  c.setAttribute('aria-label', left == null ? 'Masa' : `${Math.ceil(left)} saat lagi`);
}

/** How a question ended without the player's own answer, for finishQuestion. */
const ended = (end) => ({ timeout: end === 'timeout', skip: end === 'skip' });

/** Ends the question as it stands and shows the answer: the clock ran out, or Langkau. */
function endQuestion(end) {
  const r = round;
  if (r?.phase !== 'answer') return;
  const q = r.questions[r.i];
  if (q.input === 'order') return checkOrder(end);
  if (q.input === 'match') return checkMatch(end);
  if (q.input === 'type') return checkTyped(end);
  for (const o of document.querySelectorAll('#answers .hc-opt')) {
    o.disabled = true;
    o.classList.add(Number(o.dataset.i) === q.answer ? 'right' : 'dim');
  }
  finishQuestion({ kind: 'choice', right: false, ...ended(end) });
}

function timeUp() {
  if (round?.phase !== 'answer') return;
  playSound('timeout');
  endQuestion('timeout');
}

/** Langkau: the answer at once, for SKIP_PART of the marks. */
function skipQuestion() {
  if (round?.phase !== 'answer') return;
  playSound('part');
  endQuestion('skip');
}

// ---------- after an answer ----------

function floatPoints(at, text, minus = false) {
  if (!at || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = at.getBoundingClientRect();
  const f = h('span', `hc-float${minus ? ' minus' : ''}`, text);
  f.style.left = `${rect.left + rect.width / 2}px`;
  f.style.top = `${rect.top + Math.min(rect.height / 2, 30)}px`;
  document.body.append(f);
  setTimeout(() => f.remove(), 1200);
}

/** Marks, points and the teacher's word on an answer; then the button to go on. */
function finishQuestion(answer) {
  const r = round;
  if (!r || r.phase === 'feedback') return;
  r.phase = 'feedback';
  stopClock();
  const q = r.questions[r.i];
  // Away from the game during the question (leftQuestion): no time bonus.
  const left = r.clock?.away ? 0 : r.clock?.left ?? 0;
  const part = partFor(q, answer);
  r.streak = part >= 1 ? r.streak + 1 : 0;
  r.bestStreak = Math.max(r.bestStreak, r.streak);
  // A skip's points come off the round's total, which never goes below 0.
  const points = Math.max(-r.points, pointsFor({ part, level: r.level, left, limit: r.limit, streak: r.streak, x: r.x, weight: weightOf(q) }));
  r.points += points;
  r.answers[r.i] = { kind: answer.kind, right: answer.right, tries: answer.tries, total: answer.total, verdict: answer.verdict, timeout: answer.timeout, skip: answer.skip, points, part };
  if (answer.kind === 'share') r.answers[r.i].right = answer.right;
  renderSub();
  renderCombo(part >= 1);
  if (points) floatPoints(answer.at, points > 0 ? `+${points}` : `−${-points}`, points < 0);
  // Show what was right on the card.
  if (q.reveal?.ayah && (q.show?.hide || q.type === 'sambung' || q.type === 'dengar' || q.type === 'tulis')) {
    const [no, a] = q.reveal.ayah;
    $('#qcard').append(ayahLine(no, a));
  }
  if (q.reveal?.name) {
    $('#qcard').append(h('p', 'hc-q-ask', `Jawapan: Surah ${nameOf(q.reveal.name)}`));
    $('#q-where')?.replaceWith(whereLabel({ no: q.surah, ayah: q.show?.ayah?.[1] }));
  }
  if (q.type === 'bilangan' && part < 1) $('#qcard').append(h('p', 'hc-q-ask', `Jawapan: ${q.answers[0]} ayat`));
  let said;
  if (answer.skip) {
    said = line(LINES.langkau, { n: Math.round(-SKIP_PART * marksOf(q)) });
    teacher.gesture('nod');
  } else if (answer.timeout) {
    said = line(LINES.masaTamat);
    teacher.gesture('shake');
  } else if (part >= 1) {
    said = r.streak >= 3 && r.streak % 3 === 0 ? line(LINES.kombo, { n: r.streak }) : line(LINES.betul);
    playSound('right');
    appsWargaHaptic('notification', 'success');
    teacher.gesture('nod');
  } else if (part > 0) {
    said = line(LINES.separa);
    playSound('part');
    teacher.gesture('nod');
  } else {
    said = line(LINES.salah);
    playSound('wrong');
    appsWargaHaptic('notification', 'error');
    teacher.gesture('shake');
  }
  teacher.pose('idle');
  bubbles.game.say(said);
  if (r.daily) saveDaily();
  parkRound(); // the answer is kept: closing the app now, the round goes on from the next one
  const last = r.i + 1 >= r.questions.length;
  setFoot('next', last ? 'Lihat Keputusan' : 'Seterusnya');
  $('#btn-next').focus({ preventScroll: true });
  // Seterusnya takes room: keep the right option in sight.
  requestAnimationFrame(() => $('#answers .hc-opt.right')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
}

function nextQuestion() {
  const r = round;
  if (r?.phase !== 'feedback') return;
  playSound('tap');
  if (r.i + 1 >= r.questions.length) return finishRound('done');
  ask(r.i + 1);
}

function checkAnswer() {
  const r = round;
  if (r?.phase !== 'answer') return;
  const q = r.questions[r.i];
  if (q.input === 'order') checkOrder();
  else if (q.input === 'match') checkMatch();
  else if (q.input === 'type') checkTyped();
}

// ---------- the round's end ----------

/** What the result screen and the board need from a round (only its answered questions count). */
function resultOf(r, reason) {
  const asked = r.answers.length;
  // All the round's questions: one left unanswered (ended early) counts 0, so 6 right of 10 is 60%.
  const s = summary(r.questions, r.answers);
  return {
    daily: r.daily,
    date: r.date,
    title: r.title,
    level: r.level,
    scope: r.scope,
    review: r.review,
    x: r.x,
    playedToday: r.playedToday,
    points: r.points,
    pct: s.pct,
    grade: { key: s.grade.key, name: s.grade.name, ms: s.grade.ms, stars: s.grade.stars },
    marks: s.marks,
    outOf: s.outOf,
    right: s.right,
    skipped: s.skipped,
    unanswered: s.unanswered,
    asked,
    total: r.questions.length,
    bestStreak: s.bestStreak,
    bySurah: s.bySurah,
    // A question over several surahs (no surah) is listed by its question.
    missed: s.missed.map((m) => ({
      type: m.q.type,
      surah: m.q.surah,
      ayah: m.q.reveal?.ayah?.[1] ?? m.q.ayah,
      ask: m.q.ask,
      note: noteFor(m.q),
      skipped: Boolean(m.answer?.skip),
    })),
    seconds: Math.max(1, Math.ceil(playedMs(r, performance.now()) / 1000)),
    reason,
  };
}

/** For the result's list, the answer to a question with no ayah to show. */
function noteFor(q) {
  if (q.type === 'bilangan') return `Surah ${nameOf(q.surah)}: ${q.answers[0]} ayat`;
  if (q.type === 'urutan') return q.answer.join(' → ');
  if (q.type === 'teka') return `Surah ${nameOf(q.surah)}`;
  if (q.type === 'padan') return 'Suai padan';
  return null;
}

/** Cabaran Harian: kept on the phone after every answer, so a try cut off by closing the app still counts. */
function saveDaily() {
  const r = round;
  if (!r?.daily || r.finished) return;
  storeSet(K.daily, { date: r.date, status: 'playing', result: resultOf(r, 'closed') });
}

/** Opening the game with today's Cabaran Harian still playing: it was cut off, and counts as is. */
function settleClosedDaily() {
  const d = todaysDaily();
  if (d?.status !== 'playing' || round) return false;
  if (savedRound(true)) return false; // put aside (Jeda, or the app closed): it goes on instead
  record({ ...d.result, date: d.date, daily: true, reason: 'closed' });
  toast('Cabaran Harian yang terhenti tadi telah direkodkan.');
  return true;
}

/** Keeps a finished round: stats, progress, today's Cabaran Harian, Arked Warga's progress, the board. */
function record(result) {
  const t = stats();
  const best = result.points > t.best;
  t.played += 1;
  t.best = Math.max(t.best, result.points);
  storeSet(K.stats, t);
  const today = todayKL();
  // A Cabaran Harian settled late (paused, its day gone: settleStaleDaily) wasn't played today.
  const late = result.daily && result.date !== today;
  if (result.asked && !late) storeSet(K.streak, updateStreak(storeGet(K.streak, null), today));
  if (result.asked && !result.daily) countRound(scopeKey(result.scope));
  // Each surah tested with at least two questions (or the round's only surah) moves on.
  if (result.reason === 'done') {
    const p = progress();
    for (const [no, pct] of Object.entries(result.bySurah ?? {})) {
      const n = result.surahCount?.[no] ?? 0;
      if (n >= 2 || result.scope?.length === 1) p[no] = updateSurah(p[no], { kind: 'tulis', pct, date: today });
    }
    storeSet(K.progress, p);
  }
  if (result.daily) {
    // Never over a later day's (today's, played or begun meanwhile).
    const kept = storeGet(K.daily, null);
    if (!kept?.date || kept.date <= result.date) storeSet(K.daily, { date: result.date, status: 'done', result, sent: false });
    if (!late) recordProgress({ date: result.date, status: 'done', won: result.pct >= 50, score: result.points });
  }
  const send = result.daily || result.points > 0;
  lastResult = { ...result, best: best && result.points > 0, submit: { status: send ? 'pending' : 'skipped' } };
  if (send) submitResult(lastResult);
}

function finishRound(reason, { navigate = true } = {}) {
  const r = round;
  if (!r || r.finished) return;
  stopClock();
  const result = resultOf(r, reason);
  // How many questions each surah had (for whether it moves on in the revision schedule).
  result.surahCount = {};
  for (const q of r.questions.slice(0, r.answers.length)) if (q.surah) result.surahCount[q.surah] = (result.surahCount[q.surah] ?? 0) + 1;
  r.finished = true;
  if ($('#dlg-leave').open) $('#dlg-leave').close();
  if ($('#dlg-pause').open) $('#dlg-pause').close();
  storeDel(pausedKey(r.daily));
  record(result);
  hideKeyboard();
  if (navigate) {
    round = null;
    go('tamat', true);
  }
}

/** Leaving the game screen: a started Cabaran Harian counts as played; another round only with points. */
function leaveRound() {
  const r = round;
  if (!r) return;
  if (r.parked) parkRound(); // put aside to go on later: nothing is recorded yet
  else if (!r.finished && (r.daily || r.points > 0)) finishRound('quit', { navigate: false });
  else if (!r.finished) storeDel(pausedKey(r.daily));
  if ($('#dlg-pause').open) $('#dlg-pause').close();
  stopClock();
  stopAll();
  hideKeyboard();
  round = null;
}

// ---------- Jeda: pausing, and going on later ----------

const pausedKey = (daily) => (daily ? K.pausedDaily : K.paused);

/** A round put aside (Jeda, or the app closed mid-round), if it can still go on (pause.js). */
const savedRound = (daily) => validSaved(storeGet(pausedKey(daily), null), { daily, today: todayKL() });

/**
 * Keeps the round on the phone as it stands, to go on where it was: after Jeda, after each
 * answer, and when the page goes out of sight (the phone may close the app meanwhile).
 */
function parkRound() {
  const r = round;
  if (!r || r.finished) return;
  storeSet(pausedKey(r.daily), snapshot(r, { now: performance.now(), today: todayKL() }));
}

/**
 * Records a kept round as it stands, without showing it (as leaving it mid-way would have):
 * a written round put aside and ended, or a Cabaran Harian left paused past its day.
 */
function recordSaved(s, reason) {
  const was = round;
  round = roundFrom(s, performance.now());
  finishRound(reason, { navigate: false });
  round = was;
}

/** Goes on with a round put aside: from the question it was on, with its marks and points. */
function resumeRound(s) {
  pendingRound = null;
  unlockSound();
  round = roundFrom(s, performance.now());
  const r = round;
  if (r.daily) recordProgress({ date: r.date, status: 'playing' });
  else recordProgress();
  show('game');
  mountStage('game');
  $('#game-title').textContent = r.title;
  $('#qcard').replaceChildren();
  $('#answers').replaceChildren();
  setFoot(null);
  renderClock(1, null);
  renderSub();
  renderCombo();
  const next = r.answers.length;
  if (next >= r.questions.length) return finishRound('done'); // all answered: on to the result
  caption(r.daily ? 'Cabaran Harian' : LEVEL_NAME[r.level]);
  teacher.pose('wave');
  playSound('go');
  bubbles.game.say(line(LINES.sambung, { n: next + 1 }))
    .then(() => wait(600))
    .then(() => {
      if (round !== r) return;
      teacher.pose('idle');
      ask(next, s.at?.i === next ? s.at : null);
    });
}

/**
 * Ends the written round put aside, as leaving it mid-way would have: recorded if it has points
 * (then its result shows, when `show`), else just dropped.
 */
function endSaved({ show: showResult = true } = {}) {
  const s = savedRound(false);
  storeDel(K.paused);
  if (!s) return;
  if (!showResult) toast(`Ujian yang dijeda tadi (${s.title}) ditamatkan${s.points > 0 ? ' dan markahnya direkodkan' : ''}.`);
  if (!(s.points > 0)) return showResult && renderHome();
  recordSaved(s, 'quit');
  if (showResult) go('tamat');
}

/**
 * Opening the game with a Cabaran Harian still paused from an earlier day (it can't go on now):
 * it counts as it stood, as one closed mid-way does. The board takes yesterday's still.
 */
function settleStaleDaily() {
  const s = storeGet(K.pausedDaily, null);
  if (!s || savedRound(true)) return false; // none, or today's: it goes on instead
  storeDel(K.pausedDaily);
  const kept = validSaved(s, { daily: true, today: s.date });
  if (!kept?.answers.length) return false;
  recordSaved(kept, 'closed');
  toast('Cabaran Harian yang dijeda sebelum ini telah direkodkan.');
  return true;
}

/**
 * Starting a written round while another waits paused: it would end that one, so ask first.
 * `opts` is the round asked for (startRound's).
 */
let replacing = null;
function askReplace(opts, saved) {
  replacing = opts;
  const n = saved.answers.length;
  $('#replace-text').textContent = `Ujian yang dijeda (${saved.title}, ${n} / ${saved.questions.length} soalan dijawab) akan ditamatkan${saved.points > 0 ? ` dan ${fmt(saved.points)} matanya direkodkan` : ''}.`;
  $('#dlg-replace').showModal();
}

/** The home screen's card for a written round put aside. */
function renderResumeCard() {
  const s = savedRound(false);
  $('#resume-card').hidden = !s;
  if (!s) return;
  const n = s.answers.length;
  $('#resume-level').textContent = LEVEL_NAME[s.level] ?? '';
  $('#resume-status').textContent = `${s.title}: ${n} / ${s.questions.length} soalan dijawab · ${fmt(s.points)} mata. Sambung dari soalan ${Math.min(n + 1, s.questions.length)}.`;
}

/** Jeda: the clock stops and the question hides; go on now, later, or end the round. */
function openPause() {
  const r = round;
  if (!r || r.finished || r.leaving) return;
  const dlg = $('#dlg-pause');
  if (dlg.open || $('#dlg-leave').open) return;
  // The question open now was seen, and the clock stands still while paused: no time bonus for it.
  const open = r.phase === 'answer' && r.clock && !r.answers[r.i];
  const bonusLost = open && r.level !== 'mudah' && !(r.clock.away && r.clock.toldAway);
  if (open) Object.assign(r.clock, { away: true, toldAway: true });
  if (!r.pausedAt) r.pausedAt = performance.now();
  parkRound();
  const n = Math.max(1, Math.min(r.i + 1, r.questions.length));
  $('#pause-text').textContent = [
    `Soalan ${n} / ${r.questions.length} · ${fmt(r.points)} mata. Jam berhenti.`,
    // Cabaran Harian is the same for everyone and on the board: no going away mid-way to look
    // the answer up and come back (a closed app still waits for it, as a phone may close it).
    r.daily ? 'Sambung sekarang, atau tamatkan cabaran hari ini.' : 'Sambung sekarang, atau keluar dan sambung kemudian dari laman utama.',
    bonusLost ? 'Soalan ini tidak lagi dapat bonus masa.' : '',
  ].filter(Boolean).join(' ');
  $('#pause-park').hidden = r.daily;
  $('#pause-end').textContent = r.daily ? 'Tamatkan Cabaran Harian' : 'Tamatkan ujian';
  teacher.pose('idle');
  playSound('tap');
  dlg.showModal();
}

/**
 * The pause dialog closed (Sambung, or Esc), or the Cabaran Harian's Tamatkan? kept it going: the
 * round goes on, its paused time not counted, and it can be away (and kept) again.
 */
function pauseClosed() {
  const r = round;
  if (!r || r.finished) return;
  r.away = false;
  if (!r.pausedAt) return;
  r.pausedMs += performance.now() - r.pausedAt;
  r.pausedAt = 0;
  resetClockBase();
}

function askLeave() {
  const dlg = $('#dlg-leave');
  if (!dlg.open) dlg.showModal();
}

// ---------- result ----------

const REASON = {
  done: '',
  quit: 'Ujian ditamatkan awal.',
  closed: 'Permainan ditutup sebelum tamat. Cubaan hari ini dikira dengan markah setakat itu.',
};

/** The result's word on the round's multiplier, if it had one. */
function xNote(r) {
  if (!r.x || r.x === 1) return '';
  // Said in full: "×1.25 (seluruh Juz)" alone left players wondering what it was.
  const pct = Math.round(Math.abs(r.x - 1) * 100);
  if (r.x > 1) return `Mata bonus ${pct}% ${r.daily || !r.scope?.length ? 'dari seluruh Juz \'Amma' : 'dari Ulang Kaji'}`;
  return `Mata ${Math.round(r.x * 100)}% sahaja: kali ke-${(r.playedToday ?? 0) + 1} hari ini untuk surah yang sama. Cuba surah lain atau Juz 'Amma!`;
}

const hafalCount = () => { const p = progress(); return ORDER.filter((no) => isHafal(p[no])).length; };

function renderResult() {
  const r = lastResult;
  show('result');
  mountStage('result');
  caption(r.daily ? 'Cabaran Harian' : 'Keputusan');
  $('#res-mode').textContent = `${r.title} · ${LEVEL_NAME[r.level] ?? ''}`;
  $('#res-stars').innerHTML = stars(r.grade.stars);
  $('#res-title').textContent = r.grade.name;
  $('#res-ms').textContent = `${r.grade.ms} · ${r.pct}%`;
  // Right out of the round's questions (those left unanswered, ended early, count too).
  $('#res-marks').textContent = `${r.right}/${r.total ?? r.asked}`;
  $('#res-streak').textContent = String(r.bestStreak);
  $('#res-points').textContent = fmt(r.points);
  const extra = [];
  if (r.best) extra.push(h('span', 'res-best', 'Rekod peribadi baharu!'));
  const note = xNote(r);
  if (note) extra.push(h('span', `res-x${r.x < 1 ? ' less' : ''}`, note));
  extra.push(h('span', 'res-hafal', `Surah dihafal: ${hafalCount()} / ${ORDER.length}`));
  extra.push(h('span', null, [`Markah ${r.marks} / ${r.outOf}`, r.skipped ? `${r.skipped} dilangkau` : '', r.unanswered ? `${r.unanswered} tidak dijawab` : '', `masa ${formatTime(r.seconds)}`, REASON[r.reason]].filter(Boolean).join(' · ')));
  $('#res-extra').replaceChildren(...extra);
  renderMissed(r);
  $('#res-again').textContent = r.daily ? 'Ulang Kaji Juz \'Amma' : 'Ulang Ujian';
  renderSubmit();
  // The teacher announces the grade.
  const key = r.grade.key;
  if (key === 'mumtaz') {
    teacher.gesture('cheer');
    playSound('cheer');
  } else if (key === 'ulang') teacher.gesture('shake');
  else {
    teacher.gesture('nod');
    playSound('end');
  }
  bubbles.result.say(line(LINES.tamat[key]));
}

function renderMissed(r) {
  const box = $('#res-missed');
  box.replaceChildren();
  if (!r.missed?.length) return;
  box.append(h('h3', null, 'Ulang kaji ini'));
  const online = qariAvailable();
  for (const m of r.missed) {
    const item = h('div', 'hc-miss');
    const head = h('div', 'hc-miss-head');
    head.append(h('span', null, m.surah ? `Surah ${nameOf(m.surah)}${m.ayah ? ` · ayat ${m.ayah}` : ''}` : m.ask));
    if (m.surah) head.append(arabic('span', `سورة ${surahOf(m.surah).ar}`, 'hc-miss-ar'));
    if (m.skipped) head.firstChild.append(h('small', 'hc-miss-skip', ' · dilangkau'));
    item.append(head);
    // The ayah (or the answer's note), with the play button at the card's bottom left.
    const body = h('div', 'hc-miss-body');
    if (m.surah && m.ayah && m.type !== 'bilangan' && m.type !== 'padan') body.append(arabic('p', ayahOf(m.surah, m.ayah)[0]));
    else if (m.note) body.append(h('p', null, m.note));
    if (online && m.surah && m.ayah) {
      const play = button('hc-miss-play');
      play.setAttribute('aria-label', 'Dengar ayat');
      play.innerHTML = ICONS.speaker;
      play.addEventListener('click', () => listenOnce(m.surah, m.ayah));
      body.append(play);
    }
    if (body.childElementCount) item.append(body);
    box.append(item);
  }
}

async function listenOnce(no, a) {
  try { await playAyah(no, a); } catch { toast('Tidak dapat memainkan bacaan.'); }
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
      return msg('Jawab sekurang-kurangnya satu soalan dengan betul untuk direkodkan.');
    case 'offline':
      return msg('Papan markah belum dikonfigurasi.');
    case 'debug':
      return msg('Mod nyahpepijat: markah tidak dihantar ke papan.');
    case 'pending':
    case 'sending':
      return msg('Menghantar markah…', 'busy');
    case 'done':
      return msg('Markah direkodkan.', 'ok');
    case 'dup':
      return msg('Markah Cabaran Harian anda sudah direkodkan hari ini.', 'ok');
    case 'error': {
      msg(`Gagal menghantar: ${r.submit.msg}`, 'err');
      box.append(button('btn btn-link', 'Cuba semula', () => submitResult(r)));
    }
  }
}

async function submitResult(r) {
  const profile = loadProfile();
  if (DEBUG) {
    // Never sent later either (resendDaily): today's try was played with ?debug.
    r.submit = { status: 'debug' };
    const d = storeGet(K.daily, null);
    if (r.daily && d?.date === r.date && d.status === 'done') storeSet(K.daily, { ...d, sent: true });
    return renderSubmit();
  }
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
    r.submit = err.code === '23505' ? { status: 'dup' } : { status: 'error', msg: err.message };
  }
  // The board has today's Cabaran Harian (taken now, or already there): no need to send it again.
  if (r.daily && (r.submit.status === 'done' || r.submit.status === 'dup')) {
    const d = storeGet(K.daily, null);
    if (d?.date === r.date && d.status === 'done') storeSet(K.daily, { ...d, sent: true });
  }
  renderSubmit();
}

/** Opening the game: today's Cabaran Harian, finished but not yet on the board, is sent again. */
function resendDaily() {
  const d = todaysDaily();
  if (d?.status !== 'done' || d.sent || d.sent === undefined) return;
  submitResult({ ...d.result, date: d.date, daily: true, submit: { status: 'pending' } });
}

async function shareResult() {
  const r = lastResult;
  const head = r.daily ? `${TITLE} · Cabaran Harian ${r.date ?? ''}`.trim() : `${TITLE} · ${r.title}`;
  const starLine = r.grade.stars ? '⭐'.repeat(r.grade.stars) : '📖';
  const text = `${head}\n${starLine} ${r.grade.name} · ${r.pct}%\n${fmt(r.points)} mata`;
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

function againFromResult() {
  const r = lastResult;
  if (!r) return go('');
  if (r.daily) return askRound({ scope: [], title: 'Juz \'Amma', level: settings().level });
  askRound({ scope: r.scope ?? [], title: r.title, level: r.level, review: Boolean(r.review) });
}

// ---------- leaderboard ----------

function openBoard() {
  show('board');
  board.open(); // shared/board.js: always opens on Hari Ini
}

// ---------- keys ----------

function onKey(e) {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const r = round;
  if (document.body.dataset.screen !== 'game' || !r) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    return openPause();
  }
  if (e.target?.id === 'answer' && !$('#answer').readOnly) return; // typing in the box
  const k = e.key;
  // A focused button (an on-screen key reached with Tab, an option, Seterusnya) works itself.
  if ((k === 'Enter' || k === ' ') && e.target?.closest?.('button, a, [role="button"]')) return;
  if (r.phase === 'feedback' && (k === 'Enter' || k === ' ')) {
    e.preventDefault();
    return nextQuestion();
  }
  if (r.phase !== 'answer') return;
  const q = r.questions[r.i];
  if (q.input === 'choice') {
    const i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k.toLowerCase());
    if (i >= 0 && i < q.options.length) {
      e.preventDefault();
      choose(i);
    }
  } else if (q.input === 'type' && $('#answer')?.readOnly) {
    if (k === 'Enter') { e.preventDefault(); checkTyped(); }
    else if (k === 'Backspace') { e.preventDefault(); typeKey('back'); }
    else if (k.length === 1) { e.preventDefault(); typeKey(k); }
  } else if (k === 'Enter' && !$('#btn-check').hidden) {
    e.preventDefault();
    checkAnswer();
  }
}

/** ?debug: answers the question showing, rightly, through the same steps a player takes. */
function solve() {
  const r = round;
  if (r?.phase !== 'answer') return false;
  const q = r.questions[r.i];
  if (q.input === 'choice') choose(q.answer);
  else if (q.input === 'order') {
    for (const text of q.answer) placeTile(q.tiles.findIndex((t, i) => t.text === text && !r.placed.includes(i)));
    checkOrder();
  } else if (q.input === 'match') {
    q.pairs.forEach((rr, l) => { pickMatch('L', l); pickMatch('R', rr); });
    checkMatch();
  } else {
    $('#answer').value = q.answers[0];
    checkTyped();
  }
  return true;
}

// ---------- wiring ----------

function init() {
  initFromArked();
  initTouchButtons();
  initAppsWarga();
  initProfile({ changed: () => document.body.dataset.screen === 'home' && renderHome() });
  settleStaleDaily();
  if (!settleClosedDaily()) resendDaily(); // record() sends a settled one itself
  setGuru(settings().guru);
  for (const el of document.querySelectorAll('[data-pic]')) svgInto(el, guruSvg(el.dataset.pic));
  for (const el of document.querySelectorAll('[data-ico]')) svgInto(el, ICONS[el.dataset.ico]);
  for (const el of document.querySelectorAll('i[data-icon]')) el.replaceWith(icon(el.dataset.icon));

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
    saveSetting({ sound: !settings().sound });
    renderSound();
    appsWargaHaptic('selection');
    unlockSound();
    playSound('right');
  });
  $('#set-voice').addEventListener('click', () => {
    if (!settings().sound) return toast('Hidupkan Bunyi dahulu.');
    saveSetting({ voice: !settings().voice });
    renderSound();
    appsWargaHaptic('selection');
    unlockSound();
  });
  $('#set-ambience').addEventListener('click', () => {
    if (!settings().sound) return toast('Hidupkan Bunyi dahulu.');
    saveSetting({ ambience: !settings().ambience });
    renderSound();
    appsWargaHaptic('selection');
    unlockSound();
  });
  for (const b of document.querySelectorAll('#level-seg button')) {
    b.addEventListener('click', () => {
      saveSetting({ level: b.dataset.level });
      renderLevel();
      appsWargaHaptic('selection');
    });
  }
  for (const b of document.querySelectorAll('.hc-guru-btn')) {
    b.addEventListener('click', () => {
      unlockSound();
      saveSetting({ guru: b.dataset.guru });
      setGuru(b.dataset.guru);
      teacher.gesture('nod');
      bubbles.home.say(line(['Assalamualaikum! {saya} sedia membantu.', 'Jom mula, bersama {saya}!']));
    });
  }
  $('#btn-daily').addEventListener('click', () => go('harian'));
  $('#btn-review').addEventListener('click', () => {
    const scope = $('#btn-review').dataset.scope.split(',').map(Number).filter(Boolean);
    askRound({ scope, title: 'Ulang Kaji', review: true });
  });
  $('#btn-map').addEventListener('click', () => go('peta'));
  $('#btn-board').addEventListener('click', () => go('papan'));
  $('#map-back').addEventListener('click', () => go(''));
  $('#map-all').addEventListener('click', () => askRound({ scope: [], title: 'Juz \'Amma' }));
  $('#surah-back').addEventListener('click', () => back('peta'));
  $('#read-back').addEventListener('click', () => back('peta'));
  $('#read-play').addEventListener('click', playAll);
  $('#read-meaning').addEventListener('click', () => {
    saveSetting({ meaning: !settings().meaning });
    if (reading) renderRead(reading.no);
  });
  $('#oral-back').addEventListener('click', () => back('peta'));
  for (const b of document.querySelectorAll('#oral-mode button')) b.addEventListener('click', () => setOralMode(b.dataset.mode));
  $('#oral-mic').addEventListener('click', micPressed);
  $('#oral-help').addEventListener('click', helpWord);
  $('#oral-done').addEventListener('click', finishOral);

  $('#btn-pause').addEventListener('click', openPause);
  $('#pause-go').addEventListener('click', () => $('#dlg-pause').close());
  $('#dlg-pause').addEventListener('close', pauseClosed);
  // Tamatkan Cabaran Harian? answered Teruskan (or opened over a Jeda that couldn't open): go on.
  $('#dlg-leave').addEventListener('close', pauseClosed);
  $('#replace-go').addEventListener('click', () => {
    const opts = replacing;
    replacing = null;
    $('#dlg-replace').close();
    if (opts) startRound({ ...opts, replace: true });
  });
  $('#replace-stay').addEventListener('click', () => $('#dlg-replace').close());
  // Batal, or Esc: no new round, and the paused one still waits on the home screen.
  $('#dlg-replace').addEventListener('close', () => {
    if (!replacing) return;
    replacing = null;
    go('', true);
  });
  $('#pause-park').addEventListener('click', () => {
    const r = round;
    $('#dlg-pause').close();
    if (!r) return;
    r.parked = true;
    r.leaving = true;
    go('');
    toast('Ujian disimpan. Sambung dari laman utama.');
  });
  $('#pause-end').addEventListener('click', () => {
    const r = round;
    $('#dlg-pause').close();
    if (!r) return;
    if (r.daily) return askLeave(); // one try a day: ask first
    r.leaving = true;
    go('');
  });
  $('#resume-go').addEventListener('click', () => {
    pendingRound = { resume: true };
    go('ujian');
  });
  $('#resume-end').addEventListener('click', () => endSaved());
  $('#btn-check').addEventListener('click', checkAnswer);
  $('#btn-next').addEventListener('click', nextQuestion);
  $('#btn-skip').addEventListener('click', skipQuestion);
  $('#leave-stay').addEventListener('click', () => $('#dlg-leave').close());
  $('#leave-go').addEventListener('click', () => {
    $('#dlg-leave').close();
    if (!round) return;
    round.leaving = true;
    go('');
  });
  document.addEventListener('keydown', onKey);

  $('#res-again').addEventListener('click', againFromResult);
  $('#res-share').addEventListener('click', shareResult);
  $('#res-board').addEventListener('click', () => go('papan'));
  $('#res-home').addEventListener('click', () => go(''));
  $('#btn-board-back').addEventListener('click', () => go(''));

  // The round's bubble floats over the top of the question (round.css): the list begins below it,
  // however many lines the teacher says and however tall the class is (typing makes it smaller).
  const talk = $('#screen-game .hc-talk');
  const fitTalk = () => {
    const over = talk.getBoundingClientRect().bottom - $('#work').getBoundingClientRect().top;
    $('#screen-game').style.setProperty('--talk-h', `${Math.max(0, Math.ceil(over))}px`);
  };
  const fit = new ResizeObserver(fitTalk);
  fit.observe(talk);
  fit.observe($('#screen-game .hc-class-game'));

  onQari((on) => setQuiet(on));
  // Sound needs a touch first (browsers): the first one anywhere wakes it, and the surroundings
  // begin; a touch also brings them back after AppsWarga was put away.
  // (iOS lets sound start only on a touch's end or a click, so those too.)
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
    document.addEventListener(type, () => {
      if (!document.hidden) holdAmbience('hidden', false);
      unlockSound();
    }, { capture: true, passive: true });
  }
  renderSound();
  window.addEventListener('online', () => document.body.dataset.screen === 'read' && reading && renderReadButton());
  window.addEventListener('pagehide', () => {
    saveDaily();
    if (round && !round.finished && !round.leaving) parkRound();
  });
  // The phone's own dialogs or the app going to the background stop the oral test listening.
  document.addEventListener('visibilitychange', () => {
    holdAmbience('hidden', document.hidden);
    resetClockBase();
    if (document.hidden) {
      leftQuestion();
      pauseListening();
      awayFromRound();
    } else if (round?.away) {
      // Back from elsewhere mid-round: it waits, paused, for the player to go on.
      round.away = false;
      openPause();
    } else backToQuestion();
  });
  addEventListener('resize', drawMapPath);
  window.addEventListener('appswargaDeactivated', () => {
    holdAmbience('hidden', true);
    resetClockBase();
    leftQuestion();
    pauseListening();
    awayFromRound();
    // AppsWarga may put the game away without hiding the page (no visibilitychange to open Jeda
    // on the way back): open it now, so the paused time ends when the player goes on.
    openPause();
  });

  if (DEBUG) {
    window.__hc = { get round() { return round; }, get oral() { return currentOral(); }, choose, timeUp, skip: skipQuestion, solve, pause: openPause, LEVELS };
  }

  window.addEventListener('hashchange', route);
  route();
  // Warm the 3D class while the player looks at the home screen.
  setTimeout(() => loadStage(), 800);
  requestAnimationFrame(() => notifyAppReady());
}

init();
