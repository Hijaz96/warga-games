// Huffaz Cilik: screens, the class (the teacher and their bubbles), the written rounds and their
// clock, the oral test, results and the board. The rules are in rules.js, the questions in
// bank.js and the matching of Arabic in arabic.js (all pure, unit-tested); this file drives them.
import {
  GAME_ID, ROUND, LEVELS, LEVEL_NAME, SOON_S, MIN_ANSWER_S, partFor, pointsFor, timeLimit, summary, combo,
  gradeFor, oralPercent, updateSurah, isHafal, starsFor, dueToday, updateStreak, streakNow, judgeName,
  dailySeed, SKIP_PART, MARKS_EACH, oralCovered,
} from './rules.js';
import { makeRound, ORDER, surahOf, nameOf } from './bank.js';
import { BASMALAH } from './juz30.js';
import { NAMES } from './names.js';
import { words, tokenize, judgeWord, align } from './arabic.js';
import { LINES, GURU, say } from './lines.js';
import { createBubble, reply } from './dialog.js';
import { guruSvg, rosette, stars, ICONS } from './art.js';
import { setMuted, setQuiet, unlockSound, play as playSound } from './sound.js';
import { playAyah, playAyat, stopAll, qariAvailable, onQari } from './qari.js';
import { createReciter, speechSupported } from './recite.js';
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
const K = {
  settings: 'huffaz-cilik.settings',
  progress: 'huffaz-cilik.progress',
  streak: 'huffaz-cilik.streak',
  daily: 'huffaz-cilik.daily',
  stats: 'huffaz-cilik.stats',
};
const $ = (sel) => document.querySelector(sel);

function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }

const settings = () => ({ sound: true, guru: 'ustaz', level: 'mudah', micOk: false, meaning: false, ...storeGet(K.settings, {}) });
const saveSetting = (patch) => storeSet(K.settings, { ...settings(), ...patch });
const progress = () => storeGet(K.progress, {});
const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });
const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };

// The meanings are loaded on their own: without the file (if its terms don't allow it) the game
// just leaves out the questions on meaning.
let MAKSUD = null;
const maksudReady = import('./terjemahan.js').then((m) => { MAKSUD = m.MAKSUD; }).catch(() => {});

let round = null; // the written round under way
let pendingRound = null; // a round asked for, started once the profile is there
let lastResult = null;
let oral = null; // the oral test under way
let toastTimer = 0;

// ---------- helpers ----------

function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function button(className, text, onClick) {
  const b = h('button', className, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/** Arabic text in the Quran's font, right to left. */
function arabic(tag, text, className = '') {
  const e = h(tag, `ayah-text ${className}`.trim(), text);
  e.lang = 'ar';
  e.dir = 'rtl';
  return e;
}

function svgInto(el, svg) {
  el.innerHTML = svg;
  return el;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

const fmt = (n) => Number(n).toLocaleString('ms-MY');
const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vars = () => ({ saya: GURU[settings().guru]?.saya ?? 'Ustaz', nama: loadProfile()?.nickname ?? 'adik' });
const line = (list, extra = {}) => say(list, { ...vars(), ...extra });
const ayahOf = (no, a) => surahOf(no).ayat[a - 1];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
      if (new URLSearchParams(location.search).has('debug')) console.warn('3D class unavailable', err);
    });
  return stageLoading;
}

function setGuru(who) {
  svgInto($('#portrait'), guruSvg(who));
  stage3d?.setGuru(who);
  for (const b of document.querySelectorAll('.hc-guru-btn')) b.setAttribute('aria-checked', String(b.dataset.guru === who));
}

function caption(text) {
  const c = $('#caption');
  c.hidden = !text;
  c.textContent = text ?? '';
}

const bubbles = {
  home: createBubble($('#home-bubble'), { onTalk: teacher.talk }),
  game: createBubble($('#game-bubble'), { onTalk: teacher.talk }),
  oral: createBubble($('#oral-bubble'), { onTalk: teacher.talk }),
  result: createBubble($('#res-bubble'), { onTalk: teacher.talk }),
};

// ---------- routing (as in the other games: no game entry is left under home) ----------

function show(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  document.body.dataset.screen = name;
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
  if (head === 'ujian' || head === 'harian') {
    if (round) return show('game');
    const home = () => go('', true);
    if (head === 'harian') return withProfile(startDaily, { onCancel: home });
    if (pendingRound) return withProfile(() => startRound(pendingRound), { onCancel: home });
    return home();
  }
  // The phone's Back during a started Cabaran Harian: stay, and ask first (one try a day).
  if (round?.daily && !round.finished && !round.leaving) {
    history.pushState({ up: true, depth: (history.state?.depth ?? 0) + 1 }, '', '#/harian');
    return askLeave();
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
  const on = settings().sound;
  $('#set-sound').setAttribute('aria-checked', String(on));
  $('#set-sound-hint').textContent = on ? 'Kesan bunyi' : 'Senyap';
  setMuted(!on);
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
  if (d?.status === 'done') {
    $('#daily-status').textContent = `Selesai: ${d.result.grade?.name ?? ''} ${d.result.pct}% · ${fmt(d.result.points)} mata. Cabaran baharu esok!`;
    $('#btn-daily').textContent = 'Keputusan';
  } else {
    $('#daily-status').textContent = `${ROUND} soalan dari serata Juz 'Amma, tahap Sederhana. Sama untuk semua pemain, satu cubaan sehari.`;
    $('#btn-daily').textContent = 'Mula';
  }
  // What to revise today.
  const due = dueToday(p, today, ORDER);
  const list = $('#due-list');
  list.replaceChildren(...due.map((no) => {
    const chip = button(`hc-chip${p[no]?.last ? ' due' : ''}`, nameOf(no), () => go(`surah/${no}`));
    return chip;
  }));
  $('#btn-review').textContent = due.length > 1 ? `Uji ${due.length} Surah` : 'Uji Surah Ini';
  $('#btn-review').dataset.scope = due.join(',');
  const streak = streakNow(storeGet(K.streak, null), today);
  $('#streak').hidden = !streak;
  $('#streak').replaceChildren(svgInto(h('span'), ICONS.flame), `${streak} hari`);
  const hafal = ORDER.filter((no) => isHafal(p[no])).length;
  $('#juz-fill').style.width = `${(hafal / ORDER.length) * 100}%`;
  $('#juz-status').textContent = `${hafal} / ${ORDER.length} surah dihafal`;
  // The teacher says hello, once a visit.
  if (!greeted) {
    greeted = true;
    const fresh = !Object.keys(p).length;
    teacher.pose('wave');
    bubbles.home.say(line(fresh ? LINES.salamBaru : LINES.salam)).then(() => setTimeout(() => teacher.pose('idle'), 1200));
  } else teacher.pose('idle');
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
function askRound({ scope, title, level = settings().level }) {
  pendingRound = { scope, title, level, daily: false };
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
  await maksudReady;
  const date = todayKL();
  // The same for everyone: every surah, Sederhana, the meanings in, the listening out.
  startRound({ scope: [], title: 'Cabaran Harian', level: 'sederhana', daily: true, date, seed: dailySeed(date), online: false });
}

function startRound({ scope, title, level, daily = false, date = null, seed = randomSeed(), online = qariAvailable() }) {
  pendingRound = null;
  unlockSound();
  const questions = makeRound({ seed, level, scope, maksud: MAKSUD, online });
  round = {
    questions, answers: [], i: -1, level, scope, title, daily, date,
    points: 0, streak: 0, bestStreak: 0, started: performance.now(),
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
  reply($('#game-reply'));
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

/** Shows question `i`: the teacher asks, then the answers open and the clock starts. */
function ask(i) {
  const r = round;
  if (!r || r.finished) return;
  r.i = i;
  const q = r.questions[i];
  r.phase = 'ask';
  r.tries = 0;
  r.shownAt = performance.now();
  r.limit = timeLimit(q, r.level);
  r.clock = { left: r.limit, running: false, warned: false, lastTick: 0 };
  renderSub();
  renderClock(1, r.limit);
  caption(`Soalan ${i + 1} / ${r.questions.length}`);
  reply($('#game-reply'));
  setFoot(null);
  renderQuestion(q);
  enableAnswers(false);
  teacher.pose('point');
  const prompt = line(LINES.ask[q.type] ?? [q.ask], { surah: nameOf(q.surah) });
  bubbles.game.say(prompt).then(async () => {
    // An answer counts only MIN_ANSWER_S after the question shows.
    const since = (performance.now() - r.shownAt) / 1000;
    if (since < MIN_ANSWER_S) await wait((MIN_ANSWER_S - since) * 1000);
    if (round !== r || r.i !== i || r.phase !== 'ask') return;
    r.phase = 'answer';
    enableAnswers(true);
    startClock();
    setTimeout(() => { if (round === r && r.i === i && r.phase === 'answer') teacher.pose('idle'); }, 1500);
    if (q.show?.audio) playQuestionAudio(q);
  });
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
  try {
    await playAyah(no, a);
  } catch {
    if (round?.questions[round.i] === q) toast('Bacaan tidak dapat dimainkan. Cuba ketik Dengar.');
  }
  setQuiet(false);
  b?.classList.remove('on');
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
  const opt = q.options[i];
  finishQuestion({ kind: 'choice', right, tries: r.tries + 1, said: opt.text, ar: opt.ar, at: b });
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
    left.append(b);
  });
  q.right.forEach((t, i) => {
    const b = button(`hc-match-item${t.ar ? ' ar' : ''}`, t.text, () => pickMatch('R', i));
    b.dataset.side = 'R';
    b.dataset.i = String(i);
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
const KB = {
  ar: ['ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ئءؤرىةوزظدذ', 'أإآ'],
  latin: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  digits: ['123', '456', '789'],
};
let kbReady = false;

function buildKeyboard(script) {
  const kb = $('#keyboard');
  // kb-native is the kit's keyboard look (initKeyboard adds it once): keep it.
  kb.className = `hc-kb kb-native ${script}`;
  const rows = KB[script].map((letters, n) => {
    const row = h('div', 'kb-row');
    for (const k of letters) {
      const b = button('key', k);
      b.dataset.key = k;
      row.append(b);
    }
    if (n === KB[script].length - 1) {
      if (script === 'digits') {
        const zero = button('key', '0');
        zero.dataset.key = '0';
        row.append(zero);
      }
      if (script !== 'digits') {
        const space = button('key key-wide');
        space.dataset.key = ' ';
        space.setAttribute('aria-label', 'Ruang');
        space.innerHTML = ICONS.space;
        row.append(space);
      }
      const back = button('key key-wide');
      back.dataset.key = 'back';
      back.dataset.repeat = '';
      back.setAttribute('aria-label', 'Padam');
      back.innerHTML = ICONS.back;
      const go = button('key key-go', 'Semak');
      go.dataset.key = 'go';
      row.append(back, go);
    }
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
  else input.value += k;
}

function checkTyped(end = null) {
  const r = round;
  if (!r || (r.phase !== 'answer' && !end)) return;
  const q = r.questions[r.i];
  const input = $('#answer');
  const value = input?.value.trim() ?? '';
  const said = end === 'skip' ? '' : value;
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
    return finishQuestion({ kind: 'share', right, total: exp.length, ...ended(end), said, ar: true, at: input });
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
  finishQuestion({ kind: 'word', verdict, ...ended(end), said, ar: q.script === 'ar', at: input });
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

function tickClock() {
  const r = round;
  if (!r?.clock?.running) return;
  const now = performance.now();
  // The tick runs every 0.2 s; a longer gap is a phone that suspended the page (in the background,
  // or the AppsWarga app put away): that time is never charged to the question.
  const dt = Math.min((now - r.clock.last) / 1000, 0.5);
  r.clock.last = now;
  if (clockHeld()) return;
  r.clock.left = Math.max(0, r.clock.left - dt);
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
  const left = r.clock?.left ?? 0;
  const part = partFor(q, answer);
  r.streak = part >= 1 ? r.streak + 1 : 0;
  r.bestStreak = Math.max(r.bestStreak, r.streak);
  // A skip's points come off the round's total, which never goes below 0.
  const points = Math.max(-r.points, pointsFor({ part, level: r.level, left, limit: r.limit, streak: r.streak }));
  r.points += points;
  r.answers[r.i] = { kind: answer.kind, right: answer.right, tries: answer.tries, total: answer.total, verdict: answer.verdict, timeout: answer.timeout, skip: answer.skip, points, part };
  if (answer.kind === 'share') r.answers[r.i].right = answer.right;
  renderSub();
  renderCombo(part >= 1);
  if (answer.said) reply($('#game-reply'), { initial: (loadProfile()?.nickname ?? '?').slice(0, 1).toUpperCase(), text: answer.said, ar: answer.ar });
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
    said = line(LINES.langkau, { n: Math.round(-SKIP_PART * MARKS_EACH) });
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
  const last = r.i + 1 >= r.questions.length;
  setFoot('next', last ? 'Lihat Keputusan' : 'Seterusnya');
  $('#btn-next').focus({ preventScroll: true });
  // The reply bubble and the button take room: keep the right option in sight.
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
  const questions = r.questions.slice(0, asked);
  const s = summary(questions, r.answers);
  return {
    daily: r.daily,
    date: r.date,
    title: r.title,
    level: r.level,
    scope: r.scope,
    points: r.points,
    pct: s.pct,
    grade: { key: s.grade.key, name: s.grade.name, ms: s.grade.ms, stars: s.grade.stars },
    marks: s.marks,
    outOf: s.outOf,
    right: s.right,
    skipped: s.skipped,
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
    seconds: Math.max(1, Math.ceil((performance.now() - r.started) / 1000)),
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
  if (result.asked) storeSet(K.streak, updateStreak(storeGet(K.streak, null), today));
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
    storeSet(K.daily, { date: result.date, status: 'done', result, sent: false });
    recordProgress({ date: result.date, status: 'done', won: result.pct >= 50, score: result.points });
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
  if (!r.finished && (r.daily || r.points > 0)) finishRound('quit', { navigate: false });
  stopClock();
  stopAll();
  hideKeyboard();
  round = null;
}

function quitRound() {
  if (round?.daily && !round.finished) return askLeave();
  go('');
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

function renderResult() {
  const r = lastResult;
  show('result');
  mountStage('result');
  caption(r.daily ? 'Cabaran Harian' : 'Keputusan');
  $('#res-mode').textContent = `${r.title} · ${LEVEL_NAME[r.level] ?? ''}`;
  $('#res-stars').innerHTML = stars(r.grade.stars);
  $('#res-title').textContent = r.grade.name;
  $('#res-ms').textContent = `${r.grade.ms} · ${r.pct}%`;
  $('#res-marks').textContent = `${r.right}/${r.asked}`;
  $('#res-streak').textContent = String(r.bestStreak);
  $('#res-points').textContent = fmt(r.points);
  const extra = [];
  if (r.best) extra.push(h('span', 'res-best', 'Rekod peribadi baharu!'));
  extra.push(h('span', null, [`Markah ${r.marks} / ${r.outOf}`, r.skipped ? `${r.skipped} dilangkau` : '', `masa ${formatTime(r.seconds)}`, REASON[r.reason]].filter(Boolean).join(' · ')));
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
    if (online && m.surah && m.ayah) {
      const play = button('hc-miss-play');
      play.setAttribute('aria-label', 'Dengar ayat');
      play.innerHTML = ICONS.speaker;
      play.addEventListener('click', () => listenOnce(m.surah, m.ayah));
      head.append(play);
    }
    item.append(head);
    if (m.surah && m.ayah && m.type !== 'bilangan' && m.type !== 'padan') item.append(arabic('p', ayahOf(m.surah, m.ayah)[0]));
    else if (m.note) item.append(h('p', null, m.note));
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
  askRound({ scope: r.scope ?? [], title: r.title, level: r.level });
}

// ---------- the oral test ----------

const CHUNK = 10;

function renderOral(no) {
  show('oral');
  mountStage('oral');
  leaveOral();
  const s = surahOf(no);
  $('#oral-title').textContent = `Lisan · ${nameOf(no)}`;
  $('#oral-sub').textContent = `${s.ayat.length} ayat`;
  $('#oral-setup').hidden = false;
  $('#oral-run').hidden = true;
  caption('Ujian Lisan');
  // The ayat to recite: the whole surah if short, else in tens.
  const select = $('#oral-range');
  const ranges = [];
  if (s.ayat.length <= CHUNK + 2) ranges.push([1, s.ayat.length]);
  else for (let a = 1; a <= s.ayat.length; a += CHUNK) ranges.push([a, Math.min(s.ayat.length, a + CHUNK - 1)]);
  select.replaceChildren(...ranges.map(([a, b]) => {
    const o = h('option', null, a === 1 && b === s.ayat.length ? `Semua (${b} ayat)` : `Ayat ${a}–${b}`);
    o.value = `${a}-${b}`;
    return o;
  }));
  $('#oral-range-field').hidden = ranges.length === 1;
  setOralMode('ingat');
  $('#oral-mode').querySelector('[data-mode="sambung"]').hidden = s.ayat.length < 2;
  const can = speechSupported();
  $('#oral-note').textContent = can
    ? 'Semakan hafazan (perkataan dan susunan), bukan tajwid.'
    : 'Pelayar ini tiada pengecaman suara, jadi anda akan Semak Sendiri. Untuk semakan AI, buka dalam Chrome atau Safari.';
  $('#oral-start').onclick = () => startOralFrom(no);
  teacher.pose('idle');
  bubbles.oral.say(line(LINES.lisanMula));
}

function setOralMode(mode) {
  for (const b of document.querySelectorAll('#oral-mode button')) b.setAttribute('aria-checked', String(b.dataset.mode === mode));
}

const oralMode = () => document.querySelector('#oral-mode [aria-checked="true"]')?.dataset.mode ?? 'ingat';

function startOralFrom(no) {
  unlockSound();
  const [from, to] = $('#oral-range').value.split('-').map(Number);
  const mode = oralMode();
  if (!speechSupported()) return beginOral({ no, from, to, mode, method: 'self' });
  if (settings().micOk) return beginOral({ no, from, to, mode, method: 'ai' });
  const dlg = $('#dlg-mic');
  $('#mic-ok').onclick = () => {
    dlg.close();
    saveSetting({ micOk: true });
    beginOral({ no, from, to, mode, method: 'ai' });
  };
  $('#mic-self').onclick = () => {
    dlg.close();
    beginOral({ no, from, to, mode, method: 'self' });
  };
  dlg.showModal();
}

/**
 * Starts reciting ayat `from`–`to` of surah `no`. 'ingat': all of them from memory. 'sambung':
 * the first is heard (and shown), then up to three after it from memory.
 */
function beginOral({ no, from, to, mode, method }) {
  leaveOral();
  let cue = null;
  let first = from;
  let last = to;
  if (mode === 'sambung') {
    cue = from;
    first = from + 1;
    last = Math.min(to, from + 3);
    if (first > last) { cue = null; first = from; }
  }
  const ayat = [];
  for (let a = first; a <= last; a++) ayat.push(a);
  const expected = [];
  const wordEls = [];
  const ayahAt = []; // each expected word's ayah
  const box = $('#oral-text');
  box.replaceChildren();
  if (from === 1 && !cue) box.append(arabic('p', BASMALAH[0], 'hc-basmalah'));
  if (cue) {
    const p = arabic('p', `${ayahOf(no, cue)[0]} `, 'hc-oral-ayah cue');
    p.insertAdjacentHTML('beforeend', rosette(cue));
    box.append(p);
  }
  for (const a of ayat) {
    const [u, c] = ayahOf(no, a);
    const p = h('p', 'hc-oral-ayah');
    p.lang = 'ar';
    p.dir = 'rtl';
    const uw = words(u);
    const cw = tokenize(c);
    uw.forEach((w, i) => {
      const span = h('span', 'hc-w hide', w);
      span.dataset.k = String(expected.length);
      span.addEventListener('click', () => toggleSelfMark(Number(span.dataset.k)));
      // Semak Sendiri: a key-operable control too (renderOralWords makes it focusable then).
      span.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        toggleSelfMark(Number(span.dataset.k));
      });
      expected.push(cw[i]);
      wordEls.push(span);
      ayahAt.push(a);
      p.append(span, ' ');
    });
    p.insertAdjacentHTML('beforeend', rosette(a));
    box.append(p);
  }
  oral = {
    no, from, to, mode, method, cue, ayat, expected, wordEls, ayahAt,
    base: { status: expected.map(() => null), next: 0 }, view: null,
    helped: new Set(), // Bantu pressed ahead of words still being recognised: help, once they settle
    hintAt: -1, lastProgress: performance.now(), started: performance.now(),
    reciter: null, timer: 0, revealed: false, done: false, finishing: false,
  };
  $('#oral-setup').hidden = true;
  $('#oral-run').hidden = false;
  $('#oral-result').hidden = true;
  $('#oral-controls').hidden = false;
  $('#oral-help').hidden = false;
  renderOralWords();
  renderMic();
  if (cue && qariAvailable()) {
    bubbles.oral.say(line(LINES.lisanSambung));
    setQuiet(true);
    playAyah(no, cue).catch(() => {}).finally(() => setQuiet(false));
  } else bubbles.oral.say(line(method === 'self' ? LINES.sendiri : LINES.lisanMula));
}

function renderMic() {
  const mic = $('#oral-mic');
  if (!oral) return;
  if (oral.method === 'self') {
    mic.className = 'hc-mic self';
    mic.innerHTML = oral.revealed ? ICONS.check : ICONS.book;
    mic.setAttribute('aria-label', oral.revealed ? 'Selesai menanda' : 'Buka ayat untuk semak');
    $('#oral-help').hidden = oral.revealed;
    return;
  }
  const on = Boolean(oral.reciter?.running);
  mic.className = `hc-mic${on ? ' on' : ''}`;
  mic.innerHTML = on ? ICONS.stop : ICONS.mic;
  mic.setAttribute('aria-label', on ? 'Berhenti mendengar' : 'Mula membaca');
}

const WORD_STATE = { ok: 'betul', help: 'dibantu', miss: 'tersilap' };

/** Where the reciter is: past what was heard (settled or still being heard) and any word given by Bantu. */
function oralCursor(o) {
  let k = o.view?.next ?? o.base.next;
  while (o.helped.has(k)) k++;
  return k;
}

function renderOralWords() {
  const o = oral;
  if (!o) return;
  const st = (o.view?.status ?? o.base.status).slice();
  for (const k of o.helped) st[k] = 'help';
  const next = oralCursor(o);
  const tap = o.method === 'self' && o.revealed && !o.done;
  o.wordEls.forEach((el, k) => {
    const s = st[k];
    el.className = 'hc-w';
    if (s === 'ok' || s === 'help' || s === 'miss') el.classList.add(s);
    else if (!o.revealed && !o.done) el.classList.add('hide');
    if (k === next && !o.done && !o.revealed) el.classList.add('next');
    // Semak Sendiri's words are buttons: focusable, worked by Enter or Space, their state in words.
    if (tap) {
      el.classList.add('tap');
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
    } else {
      el.removeAttribute('tabindex');
      el.removeAttribute('role');
    }
    const shown = !el.classList.contains('hide');
    if (shown && WORD_STATE[s]) el.setAttribute('aria-label', `${el.textContent}: ${WORD_STATE[s]}`);
    else if (shown) el.removeAttribute('aria-label');
    else el.setAttribute('aria-label', 'perkataan tersembunyi');
  });
  const cur = o.wordEls[next];
  if (cur && !o.done) cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function micPressed() {
  const o = oral;
  if (!o || o.done) return;
  unlockSound();
  if (o.method === 'self') {
    if (!o.revealed) {
      // Recited from memory: now open the ayat, and mark what slipped.
      o.revealed = true;
      o.base.status = o.base.status.map((s) => s ?? 'ok');
      bubbles.oral.say('Ketik perkataan yang tersilap atau tertinggal. Ketik lagi untuk "dibantu".');
      renderOralWords();
      renderMic();
      return;
    }
    return finishOral();
  }
  if (o.reciter?.running) {
    o.reciter.stop();
    renderMic();
    teacher.pose('idle');
    return;
  }
  stopAll();
  // Bound to this test: words a stopped recognizer hands over late never reach a later test.
  o.reciter ??= createReciter({
    onHeard: (settled, interim) => heard(o, settled, interim),
    onState: () => { if (oral === o) renderMic(); },
    onError: (code) => {
      if (oral !== o || o.done) return;
      renderMic();
      if (code === 'denied' || code === 'unsupported' || code === 'network' || code === 'audio-capture' || code === 'start') {
        toast(code === 'network' ? 'Semakan suara perlukan internet. Beralih ke Semak Sendiri.' : 'Mikrofon tidak dapat digunakan. Beralih ke Semak Sendiri.');
        o.method = 'self';
        o.view = null; // what was only being heard is no longer shown: the player marks it now
        clearInterval(o.timer);
        renderOralWords();
        renderMic();
        bubbles.oral.say(line(LINES.sendiri));
      }
    },
  });
  playSound('mic');
  o.reciter.start();
  o.lastProgress = performance.now();
  teacher.pose('listen');
  bubbles.oral.say(line(LINES.lisanDengar));
  clearInterval(o.timer);
  o.timer = setInterval(watchStuck, 1000);
  renderMic();
}

/** What recognition heard: the settled words move the place on; the rest only show. */
function heard(o, settled, interim) {
  if (oral !== o || o.done) return;
  const before = oralCursor(o);
  if (settled) o.base = align(o.expected, tokenize(settled), o.base.next, o.base.status);
  o.view = interim ? align(o.expected, tokenize(interim), o.base.next, o.base.status) : null;
  // A word found after its hint counts as helped.
  for (const st of [o.base.status, o.view?.status].filter(Boolean)) if (o.hintAt >= 0 && st[o.hintAt] === 'ok') st[o.hintAt] = 'help';
  settleHelped(o);
  if (oralCursor(o) > before) o.lastProgress = performance.now();
  renderOralWords();
  // Every word settled (or given): done. finishOral() takes in any last words still arriving.
  if (!o.finishing && o.base.next >= o.expected.length) finishOral();
}

/**
 * Words given by Bantu while the words before them were still being recognised: once those
 * settle and the cursor reaches a given word, it becomes 'help' and the cursor goes past it.
 */
function settleHelped(o) {
  for (const k of [...o.helped].sort((a, b) => a - b)) {
    if (k > o.base.next) break;
    o.base.status[k] = 'help';
    if (k === o.base.next) o.base.next = k + 1;
    o.helped.delete(k);
  }
}

function watchStuck() {
  const o = oral;
  if (!o || o.done || !o.reciter?.running) return;
  const next = oralCursor(o);
  if (performance.now() - o.lastProgress > 6000 && o.hintAt !== next && next < o.expected.length) {
    o.hintAt = next;
    const w = o.wordEls[next].textContent;
    bubbles.oral.say(line(LINES.lisanBantu), { extra: arabic('span', `${[...w].slice(0, 2).join('')}…`) });
  }
}

/** Bantu: shows the next word, which counts half. */
function helpWord() {
  const o = oral;
  if (!o || o.done) return;
  const k = oralCursor(o);
  if (k >= o.expected.length) return;
  // The words before it may still be only heard (not settled): keep them, and the given word
  // waits as helped until they settle (settleHelped), so none is lost or counted missed.
  o.helped.add(k);
  settleHelped(o);
  o.lastProgress = performance.now();
  playSound('tap');
  renderOralWords();
  if (o.method === 'ai' && o.base.next >= o.expected.length) finishOral();
}

/** Semak Sendiri: a tap cycles a word through right, missed and helped. */
function toggleSelfMark(k) {
  const o = oral;
  if (!o || o.method !== 'self' || !o.revealed || o.done) return;
  const order = ['ok', 'miss', 'help'];
  const now = o.base.status[k] ?? 'ok';
  o.base.status[k] = order[(order.indexOf(now) + 1) % order.length];
  playSound('tap');
  renderOralWords();
}

async function finishOral() {
  const o = oral;
  if (!o || o.done || o.finishing) return;
  o.finishing = true;
  clearInterval(o.timer);
  $('#oral-controls').inert = true;
  // Stopping hands over the words still being heard as final: take them in before marking.
  if (o.reciter) await o.reciter.stop();
  if (oral !== o) return; // left the test meanwhile
  // Words shown as heard that never settled (recognition ended without saying) still count.
  if (o.view) {
    o.base = { status: o.view.status, next: o.view.next };
    o.view = null;
    settleHelped(o);
  }
  for (const k of o.helped) o.base.status[k] = 'help';
  o.helped.clear();
  o.done = true;
  $('#oral-controls').inert = false;
  o.base.status = o.base.status.map((s) => (s === 'ok' || s === 'help' ? s : 'miss'));
  renderOralWords();
  const pct = oralPercent(o.base.status);
  const grade = gradeFor(pct);
  const today = todayKL();
  // Each ayah recited gets its own mark; the surah's oral mark waits for all of them (updateSurah).
  const perAyah = {};
  for (const a of o.ayat) perAyah[a] = oralPercent(o.base.status.filter((_, k) => o.ayahAt[k] === a));
  const p = progress();
  p[o.no] = updateSurah(p[o.no], { kind: 'lisan', pct, date: today, ayat: perAyah, total: surahOf(o.no).ayat.length });
  storeSet(K.progress, p);
  storeSet(K.streak, updateStreak(storeGet(K.streak, null), today));
  $('#oral-controls').hidden = true;
  const res = $('#oral-result');
  res.hidden = false;
  const score = h('div', 'hc-oral-score');
  score.append(h('b', null, `${pct}%`), h('span', null, `${grade.name}${o.method === 'self' ? ' (semak sendiri)' : ''}`));
  const starRow = h('div', 'hc-stars');
  starRow.innerHTML = stars(grade.stars);
  const legend = h('div', 'hc-legend');
  for (const [c, t] of [['var(--ok)', 'Betul'], ['var(--gold)', 'Dibantu'], ['var(--bad)', 'Tersilap']]) {
    const s = h('span', null, t);
    s.style.setProperty('--c', c);
    legend.append(s);
  }
  const actions = h('div', 'res-row');
  actions.append(
    button('btn btn-primary', 'Ulang', () => beginOral({ no: o.no, from: o.from, to: o.to, mode: o.mode, method: speechSupported() && o.method === 'ai' ? 'ai' : 'self' })),
    button('btn btn-ghost', 'Pilih Ayat', () => renderOral(o.no)),
  );
  const parts = [starRow, score, legend];
  if (qariAvailable()) {
    const listen = button('hc-listen', null, () => {
      setQuiet(true);
      playAyat(o.no, o.ayat).catch(() => toast('Tidak dapat memainkan bacaan.')).finally(() => setQuiet(false));
    });
    listen.append(svgInto(h('span'), ICONS.speaker), 'Dengar bacaan qari');
    parts.push(listen);
  }
  parts.push(h('p', 'hc-oral-note', 'Semakan hafazan (perkataan dan susunan), bukan tajwid.'), actions);
  res.replaceChildren(...parts);
  teacher.pose('idle');
  if (grade.key === 'mumtaz') {
    teacher.gesture('cheer');
    playSound('cheer');
  } else if (grade.key === 'ulang') teacher.gesture('shake');
  else {
    teacher.gesture('nod');
    playSound('end');
  }
  bubbles.oral.say(line(LINES.tamat[grade.key]));
  appsWargaHaptic('notification', pct >= 50 ? 'success' : 'warning');
}

function leaveOral() {
  const o = oral;
  if (!o) return;
  o.reciter?.dispose(); // nothing it hears later reaches another test
  clearInterval(o.timer);
  stopAll();
  oral = null;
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
    else if (k.length === 1) { e.preventDefault(); typeKey(q.script === 'latin' ? k.toLowerCase() : k); }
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
    askRound({ scope, title: 'Ulang Kaji' });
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

  $('#btn-quit').addEventListener('click', quitRound);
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

  onQari((on) => setQuiet(on));
  window.addEventListener('online', () => document.body.dataset.screen === 'read' && reading && renderReadButton());
  window.addEventListener('pagehide', saveDaily);
  // The phone's own dialogs or the app going to the background stop the oral test listening.
  document.addEventListener('visibilitychange', () => {
    resetClockBase();
    if (document.hidden && oral?.reciter?.running) { oral.reciter.stop(); renderMic(); }
  });
  addEventListener('resize', drawMapPath);
  window.addEventListener('appswargaDeactivated', () => {
    resetClockBase();
    if (oral?.reciter?.running) { oral.reciter.stop(); renderMic(); }
  });

  if (new URLSearchParams(location.search).has('debug')) {
    window.__hc = { get round() { return round; }, get oral() { return oral; }, choose, timeUp, skip: skipQuestion, solve, LEVELS };
  }

  window.addEventListener('hashchange', route);
  route();
  // Warm the 3D class while the player looks at the home screen.
  setTimeout(() => loadStage(), 800);
  requestAnimationFrame(() => notifyAppReady());
}

init();
