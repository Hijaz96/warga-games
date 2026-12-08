// Hikayat Warga: the screens, the identity card, the tabs, the year's questions and the end of
// a life. The rules are in life.js (pure, unit-tested); this file shows them and saves the life
// on the phone after every change. A life is a round: when it ends, its points (lifeScore, with
// the generation's multiplier) go to the Papan Markah once, with the time spent playing it.
import {
  newLife, ageUp, choose, pendingChoices, study, club, applyJob, jobBlock, workHard, resign, saveAsb,
  takeAsb, payDebt, buy, sell, findPartner, marry, breakUp, haveBaby, spendTime, giveMoney, activity,
  netWorth, estate, heirs, partner, children, continueAs, legacyWord, jobById, studying, ethnicity,
  rm, uniOpen, diplomaBasics, degreeBasics, activityCost, PRICE_RISE, priceSteps, activityText, activityBlock, activitiesFor, ACTIVITY_GROUPS, pets, isPet, checkUp, stageLabel, signOf, honorific, tidySaved, eventText, eventTitle, treatCost, checkCost, DIVORCE_COST, WEDDING_COST, diseaseById, treat, tryIvf, adopt,
  ivfCost, priceOf, buyBlock, ADOPT_COST, hasInfant, ADULT, SAVE_VERSION, takeLicense, buyOnLoan, LICENSE_COST, payAlong, lifeScore,
  DESTINIES, JAILED, STEP_AT, shownTracks, fateLine, honorTitle,
} from './life.js';
import { STATES, ETHNICITIES, JOBS, VEHICLES, HOMES, COURSES, UNI_CREDITS, HABITS, LOAN_YEARS } from './data.js';
import { eventById } from './events.js';
import { personSvg, petSvg, graveSvg, iconSvg } from './art.js';
import { initAppsWarga, appsWargaHaptic, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked } from '../../shared/arked-link.js';
import { gameKey, readShared, writeShared, syncShared } from '../../shared/shared-store.js';
import { enhanceSelect } from '../../shared/select.js';
import { hardReload } from '../../shared/reload.js';
import { initProfile, loadProfile, withProfile } from '../../shared/profile.js';
import * as lb from '../../shared/leaderboard.js';
import { uuid } from '../../shared/uuid.js';
import { createBoard } from '../../shared/board.js';
import { todayKL } from '../../shared/rng.js';
import { setMuted, unlockSound, play as playSound, cueFor } from './sound.js';

const GAME_ID = 'simulasi-hidup';
const SAVE_KEY = 'hidup.save';
const SOUND_KEY = 'hidup.sound'; // 'off' when the player turned the sounds off
const SCREENS = ['home', 'game', 'board'];
const TABS = { hidup: 'Hidup', kerjaya: 'Kerjaya', aset: 'Aset', keluarga: 'Keluarga', aktiviti: 'Aktiviti' };
const rng = Math.random;
const $ = (sel) => document.querySelector(sel);

let life = null; // the life being lived (or just ended), as life.js keeps it
let tab = 'hidup';
let peek = false; // a finished life: the memorial put aside to read the diary
let lastTap = 0; // when the player last touched the game (play time, below)
let busy = false; // a result being awaited (suspense, below): no other tap until it is shown
let holding = false; // the SPM slip or an appeal held back while the result is awaited
let calmUntil = 0; // taps on choices and rows are ignored until then (a double tap, below)
let shownDoc = ''; // what the overlay shows now: a new question gets the calm and the focus
const board = createBoard({ game: GAME_ID }); // Papan Markah (shared/board.js)

// ---------- saving ----------

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s?.v !== SAVE_VERSION) return null;
    s.lineId ??= uuid(); // the family's id for the hub (a save from before it)
    return tidySaved(s);
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(life));
  } catch { /* full or unavailable: the life still goes on this visit */ }
}

/** Tells Arked Warga this game was played (arked.game.simulasi-hidup). */
function recordProgress() {
  writeShared(gameKey(GAME_ID), { ...(readShared(gameKey(GAME_ID)) ?? {}), lastPlayedAt: Date.now(), daily: null });
}

// ---------- text ----------

const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Diary text: escaped, with *stars* made bold. */
const rich = (t) => escapeHtml(t).replace(/\*([^*]+)\*/g, '<b>$1</b>');
const yearOf = (s, age = s.age) => s.born + age;

let toastTimer = 0;
function toast(msg) {
  if (!msg) return;
  const t = $('#toast');
  t.textContent = msg;
  // Just under the app bar of the screen in view (its height changes inside AppsWarga).
  const bar = document.querySelector('.screen:not([hidden]) .sh-bar, .screen:not([hidden]) .home-head');
  if (bar) t.style.setProperty('--toast-top', `${Math.round(bar.getBoundingClientRect().bottom) + 8}px`);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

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
  if (path === 'hidup' && life) {
    endIfDead(); // a death left unscored (the page left during a wait): scored now
    return renderGame();
  }
  if (path === 'papan') {
    show('board');
    return board.open(); // shared/board.js: always opens on Hari Ini
  }
  renderHome();
}

// ---------- play time and the score ----------

/** A gap longer than this between taps is not counted: the player was away. */
const IDLE_MS = 60_000;

/**
 * Counts the time since the last tap on the game screen into the life's play time. After a
 * death, the time on the memorial (reading it, choosing an heir) is kept apart in `afterMs`: it
 * goes to the heir's play time, as the family is played on (takeOver).
 */
function tick() {
  const now = Date.now();
  if (life && lastTap) {
    const gap = Math.min(now - lastTap, IDLE_MS);
    if (life.alive) life.playMs = (life.playMs ?? 0) + gap;
    else life.afterMs = Math.min((life.afterMs ?? 0) + gap, IDLE_MS);
  }
  lastTap = now;
}

/** A life that has just ended: its points, kept with it, and queued for the Papan Markah. */
function endIfDead() {
  if (!life || life.alive || life.score) return false;
  life.score = lifeScore(life);
  // Sent with the family (`chain`): the hub checks the points against the family's play time,
  // so an heir who dies at the first tap still counts; and with its own id, so it counts once.
  const id = uuid();
  queueRound({ id, points: life.score.total, seconds: playSeconds(life), date: todayKL(), at: Date.now(), chain: life.lineId });
  life.submit = { status: 'new', id };
  save();
  flushRounds();
  return true;
}

// ---------- rounds not yet sent ----------

// A round waits here until the hub has it: no profile yet, no connection, an error, or the page
// closed mid-send. It goes on load, after a profile is set, and after each one sent, one every
// ROUND_GAP (the hub takes one round a player and game each 10 s). Only a success takes it off.
const UNSENT_KEY = 'hidup.unsent';
const UNSENT_MAX = 20;
const ROUND_GAP = 11_000;
const MAX_PER_SEC = 1000; // arked_games.max_points_per_sec for simulasi-hidup
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A life's play time as the hub takes it: 1 s to a day. */
const playSeconds = (s) => Math.min(86_400, Math.max(1, Math.round((s.playMs ?? 0) / 1000)));
let flushing = false;
let flushTimer = 0;

function unsentRounds() {
  try {
    const q = JSON.parse(localStorage.getItem(UNSENT_KEY));
    return Array.isArray(q) ? q.filter((r) => r && r.id && Number.isFinite(r.points)) : [];
  } catch {
    return [];
  }
}

function keepUnsent(q) {
  try {
    localStorage.setItem(UNSENT_KEY, JSON.stringify(q.slice(-UNSENT_MAX)));
  } catch { /* full or unavailable */ }
}

function queueRound(round) {
  const q = unsentRounds();
  if (!q.some((r) => r.id === round.id)) keepUnsent([...q, round]);
}

const dropRound = (id) => keepUnsent(unsentRounds().filter((r) => r.id !== id));

/**
 * The status of round `id` on the memorial: on its own life, and on the life shown while its round
 * waits behind it (an older one that has no profile, no connection or an error holds up the rest).
 */
function markRound(id, status, msg) {
  const mine = life?.submit?.id === id;
  const behind = !mine && life?.submit?.id && ['sending', 'profile', 'offline', 'error'].includes(status)
    && unsentRounds().some((r) => r.id === life.submit.id);
  if (!mine && !behind) return;
  life.submit = { ...life.submit, status, ...(msg ? { msg } : { msg: undefined }) };
  save();
  renderSubmit();
}

/** The hub's date rule: a round's day may be yesterday, today or tomorrow; an older one counts today. */
function roundDate(date) {
  const day = (d) => Date.parse(`${d}T00:00:00Z`);
  return date && Math.abs(day(date) - day(todayKL())) <= 86_400_000 ? date : null;
}

/** Sends the waiting rounds, oldest first, one at a time: never two at once, never one twice. */
async function flushRounds() {
  if (flushing) return;
  flushing = true;
  clearTimeout(flushTimer);
  let again = false;
  try {
    const round = unsentRounds()[0];
    if (!round) return;
    if (!lb.boardsConfigured()) return markRound(round.id, 'offline');
    const profile = loadProfile();
    if (!profile) return markRound(round.id, 'profile');
    markRound(round.id, 'sending');
    try {
      await lb.recordRound({
        game: GAME_ID, profile, points: round.points, seconds: round.seconds, date: roundDate(round.date),
        roundId: UUID.test(round.id) ? round.id : null, chainId: round.chain ?? null,
      });
      dropRound(round.id);
      markRound(round.id, 'done');
      again = true;
    } catch (err) {
      if (err?.code === '54000') {
        // Too soon after the last round: it waits its turn.
        markRound(round.id, 'sending');
        again = true;
      } else if (err?.code === '22023' && /munasabah/i.test(err.message ?? '') && !round.capped
        && round.points > round.seconds * MAX_PER_SEC) {
        // Over its own seconds and refused (a hub without the family check, or a family's first
        // rounds not on it): it goes once more with what its time allows, and the memorial says so.
        const points = round.seconds * MAX_PER_SEC;
        keepUnsent(unsentRounds().map((r) => (r.id === round.id ? { ...r, points, capped: true } : r)));
        if (life?.submit?.id === round.id) life.submit = { ...life.submit, capped: points };
        markRound(round.id, 'sending');
        again = true;
      } else if (err?.code === '22023' && !/profil/i.test(err.message ?? '')) {
        // A round the hub will never take (its points or its day): sending it again can't help.
        dropRound(round.id);
        markRound(round.id, 'refused', err.message);
        again = true;
      } else {
        markRound(round.id, 'error', err?.message ?? '');
      }
    }
  } finally {
    flushing = false;
    if (again && unsentRounds().length) flushTimer = setTimeout(flushRounds, ROUND_GAP);
  }
}

/**
 * A life that ended before the queue: its round, if never sent, joins the queue. One left
 * mid-send before round ids may already be on the board, and goes again.
 */
function queueOldRound(s) {
  if (!s || s.alive || !s.score || s.score.old || s.submit?.id || s.submit?.status === 'done') return;
  const id = uuid();
  queueRound({ id, points: s.score.total, seconds: playSeconds(s), date: null, at: Date.now(), chain: s.lineId });
  s.submit = { status: 'new', id };
  save();
}

// ---------- sound ----------

const soundOn = () => localStorage.getItem(SOUND_KEY) !== 'off';

function renderSound() {
  const on = soundOn();
  setMuted(!on);
  $('#set-sound').setAttribute('aria-checked', String(on));
  $('#set-sound-hint').textContent = on ? 'Kesan bunyi' : 'Senyap';
}

/** What just happened, heard: the diary lines written since `before`, a death, a question. */
function hear(before, { died = false, fallback = null } = {}) {
  playSound(cueFor(life?.log.slice(before) ?? [], { died, asks: Boolean(life?.pending) }) ?? fallback);
}

/** The memorial's line about the Papan Markah. An unsent round waits on the phone, never lost. */
function submitHtml(s) {
  if (s.score?.old) return 'Hidup ini tamat sebelum markah diperkenalkan.';
  const btn = (attr, label) => ` <button type="button" class="btn btn-link" ${attr}>${label}</button>`;
  const capped = s.submit?.capped != null ? ` (${num(s.submit.capped)} mata, terhad oleh masa bermain)` : '';
  switch (s.submit?.status) {
    case 'done': return `Direkodkan dalam Papan Markah${capped}.${btn('data-board', 'Lihat')}`;
    case 'sending': case 'new': return 'Menghantar ke Papan Markah…';
    case 'profile': return `Tetapkan profil untuk masuk Papan Markah. Markah disimpan sehingga dihantar.${btn('data-profile', 'Tetapkan profil')}`;
    case 'offline': return 'Papan Markah tidak tersedia.';
    case 'refused': return `Papan Markah tidak menerima markah ini: ${escapeHtml((s.submit.msg ?? '').replace(/\.$/, ''))}.`;
    case 'error': return `Gagal menghantar: ${escapeHtml((s.submit.msg ?? '').replace(/\.$/, ''))}. Markah disimpan.${btn('data-resend', 'Cuba semula')}`;
    default: return '';
  }
}

function renderSubmit() {
  const el = $('#score-send');
  if (el && life && !life.alive) el.innerHTML = submitHtml(life);
}

// ---------- home ----------

function statusOf(s) {
  if (!s.alive) return 'Meninggal dunia';
  if (s.jail) return `Banduan, ${s.jail} tahun lagi`;
  if (s.job) return s.job.title;
  const e = s.edu;
  if (e.stage === 'universiti') return `Pelajar ${e.school}`;
  if (e.stage === 'rendah') return 'Murid sekolah rendah';
  if (e.stage === 'menengah') return 'Pelajar sekolah menengah';
  if (e.stage === 'tadika') return 'Murid tadika';
  if (e.stage === 'taska') return `Murid ${e.school}`;
  if (s.age < 5) return s.age < 2 ? 'Bayi' : 'Kanak-kanak';
  if (s.retired) return 'Pesara';
  if (s.age >= ADULT) return 'Belum bekerja';
  return 'Lepasan SPM';
}

function pictureOf(s) {
  return s.alive ? personSvg({ ...s, happy: s.stats.happy >= 35 }) : graveSvg();
}

function renderHome() {
  show('home');
  const s = life;
  $('#saved').hidden = !s;
  $('#btn-new').classList.toggle('btn-gold', !s || !s.alive);
  $('#btn-new').classList.toggle('btn-ghost', Boolean(s?.alive));
  if (!s) return;
  $('#saved-pic').innerHTML = pictureOf(s);
  $('#saved-tag').textContent = `Generasi ${s.gen}`;
  $('#saved-name').textContent = s.name;
  $('#saved-meta').textContent = s.alive
    ? `${s.age} tahun · ${statusOf(s)}`
    : heirs(s).length ? `Meninggal dunia, ${s.age} tahun · Pilih pewaris` : `Meninggal dunia, ${s.age} tahun`;
  $('#btn-continue').textContent = s.alive ? 'Sambung' : 'Lihat';
}

// ---------- the game screen ----------

const STAT_INFO = [
  ['happy', 'Kebahagiaan'],
  ['health', 'Kesihatan'],
  ['smarts', 'Kepintaran'],
  ['looks', 'Rupa'],
];

function renderCard() {
  const s = life;
  $('#card-gen').textContent = `Gen ${s.gen}`;
  $('#card-pic').innerHTML = pictureOf(s);
  $('#card-name').textContent = s.name;
  $('#card-age').textContent = `${s.age} tahun`;
  $('#card-state').textContent = s.state;
  $('#card-status').textContent = statusOf(s);
  const money = $('#card-money');
  money.textContent = rm(s.money);
  money.classList.toggle('neg', s.money < 0);
  $('#card').classList.toggle('gone', !s.alive);
}

function renderStats() {
  $('#stats').innerHTML = STAT_INFO.map(([k, name]) => {
    const v = life.stats[k];
    return `<div class="sh-stat${v < 30 ? ' low' : v < 55 ? ' mid' : ''}" data-stat="${k}">
      ${iconSvg(k)}
      <span class="sh-stat-name">${name}</span>
      <span class="sh-stat-bar"><i style="width:${v}%"></i></span>
      <b>${v}%</b>
    </div>`;
  }).join('');
}

function renderTabs() {
  for (const b of document.querySelectorAll('.sh-tabs [data-tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    if (!b.firstChild) b.innerHTML = `${iconSvg(b.dataset.tab)}<span>${TABS[b.dataset.tab]}</span>`;
  }
  // The pill slides to the chosen tab (hidup.css, .sh-tabs::before).
  $('.sh-tabs').style.setProperty('--tab-index', String(Object.keys(TABS).indexOf(tab)));
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long a tap on a choice or a row is ignored after it changed: a double tap, or a repeated Enter. */
const CALM_MS = 350;
const settle = () => { calmUntil = performance.now() + CALM_MS; };
const settling = () => performance.now() < calmUntil;

function renderNext() {
  const s = life;
  const btn = $('#btn-next');
  if (!s.alive) {
    $('#next-year').textContent = yearOf(s);
    $('#next-label').textContent = 'Kenangan Hidup';
    $('#next-sub').textContent = heirs(s).length ? 'Pilih pewaris' : 'Mula hidup baharu';
  } else {
    $('#next-year').textContent = yearOf(s, s.age + 1);
    $('#next-label').textContent = 'Tahun Depan';
    $('#next-sub').textContent = `Umur ${s.age + 1}`;
  }
  btn.disabled = Boolean(s.alive && s.pending);
}

function renderGame() {
  show('game');
  $('#screen-game').classList.toggle('critical', critical());
  renderCard();
  renderStats();
  renderTabs();
  renderPanel();
  renderNext();
  renderOverlay();
}

/** Redraws after a change, keeping the panel where it was scrolled (the diary goes to its end). */
function refresh() {
  const panel = $('#panel');
  const top = panel.scrollTop;
  renderGame();
  if (tab !== 'hidup') panel.scrollTop = top;
}

// ---------- the panel ----------

function renderPanel() {
  const panel = $('#panel');
  panel.dataset.tab = tab;
  panel.innerHTML = { hidup: diaryHtml, kerjaya: careerHtml, aset: assetsHtml, keluarga: familyHtml, aktiviti: activitiesHtml }[tab]();
  settle(); // the rows have moved: a second tap of a double tap lands on nothing
  if (tab === 'hidup') panel.scrollTop = panel.scrollHeight;
}

function diaryHtml() {
  const s = life;
  let html = '';
  let age = -1;
  for (const e of s.log) {
    if (e.age !== age) {
      if (age !== -1) html += '</section>';
      age = e.age;
      html += `<section class="sh-year"><h3><span>Umur ${age}</span><small>${yearOf(s, age)}</small></h3>`;
    }
    html += `<p class="sh-entry${e.tone ? ` t-${e.tone}` : ''}">${rich(e.text)}</p>`;
  }
  return `${html}</section>`;
}

/** A row in a list: a picture or icon, a title and lines under it, and a button (or a note). */
function row({ pic, title, lines = [], action = null, extra = '', cls = '' }) {
  const btn = action
    ? action.off
      ? `<span class="sh-row-note">${escapeHtml(action.off)}</span>`
      : `<button type="button" class="sh-act${action.kind ? ` ${action.kind}` : ''}" data-do="${action.do}"${action.arg != null ? ` data-arg="${escapeHtml(action.arg)}"` : ''}>${escapeHtml(action.label)}</button>`
    : '';
  return `<div class="sh-row${cls ? ` ${cls}` : ''}">
    ${pic ? `<span class="sh-row-pic">${pic}</span>` : ''}
    <span class="sh-row-text"><strong>${escapeHtml(title)}</strong>${lines.map((l) => `<small>${l}</small>`).join('')}${extra}</span>
    ${btn}
  </div>`;
}

const doneThisYear = (key) => life.done.includes(key);
const group = (title, body, note = '') => `<section class="sh-group"><h3>${escapeHtml(title)}${note ? `<small>${escapeHtml(note)}</small>` : ''}</h3>${body}</section>`;
const buttons = (list) => `<div class="sh-buttons">${list.filter(Boolean).map((b) => `<button type="button" class="btn ${b.kind ?? 'btn-ghost'}" data-do="${b.do}"${b.arg != null ? ` data-arg="${escapeHtml(b.arg)}"` : ''}${b.off ? ' disabled' : ''}>${escapeHtml(b.label)}</button>`).join('')}</div>`;

/** While in prison, the tabs say so and nothing can be done. */
const jailNote = (s) => (s.jail ? `<p class="sh-note sh-jail">${JAILED}: baki hukuman ${s.jail} tahun. Tekan Tahun Depan untuk menjalani hukuman.</p>` : '');

/** A medal for a future reached: its step in the middle (gold, or red for a dark one). */
function medalSvg(step, dark) {
  const [a, b, ink] = dark ? ['#f07a84', '#c22f3d', '#fff'] : ['#ffd766', '#e9a91f', '#5a3a00'];
  return `<svg class="sh-medal" viewBox="0 0 48 56" aria-hidden="true">
    <path d="M14 2h8l4 16h-8zM34 2h-8l-4 16h8z" fill="${dark ? '#7a2530' : '#7b1fa2'}"/>
    <circle cx="24" cy="34" r="19" fill="${b}"/><circle cx="24" cy="34" r="15" fill="${a}"/>
    <text x="24" y="40.5" text-anchor="middle" font-size="17" font-weight="800" fill="${ink}">${step}</text>
  </svg>`;
}

/**
 * Hala tuju: the futures reached (takdir.js) as medals, each with its three steps and the next
 * one; then the strongest tendencies as bars, with a tick where each step opens; then the
 * followers. Nothing shows until a tendency is there.
 */
function pathHtml(s) {
  const tracks = shownTracks(s).slice(0, 4);
  const reached = DESTINIES.filter((d) => s.fate?.[d.id]).sort((a, b) => s.fate[b.id] - s.fate[a.id]);
  if (!tracks.length && !reached.length && !s.followers) return '';
  const fates = reached.map((d) => {
    const n = s.fate[d.id];
    const next = n === 3 ? (d.crime ? 'Puncak jalan gelap' : 'Puncak dicapai!') : `Seterusnya: ${d.steps[n]}`;
    return `<div class="sh-fate${d.crime ? ' dark' : ''}${n === 3 ? ' top' : ''}">
      ${medalSvg(n, d.crime)}
      <div class="sh-fate-body">
        <small>${escapeHtml(d.name)}</small>
        <strong>${escapeHtml(d.steps[n - 1])}</strong>
        <span class="sh-fate-steps">${[1, 2, 3].map((k) => `<i${k <= n ? ' class="on"' : ''}></i>`).join('')}</span>
        <em>${escapeHtml(next)}</em>
      </div>
    </div>`;
  }).join('');
  const levelTone = { Menonjol: 'good', Berkembang: 'mid', Berputik: 'low' };
  const bars = tracks.map(({ track, value, level }) => `<div class="sh-track ${track.dark ? 'dark' : levelTone[level]}">
      <span class="sh-track-head"><strong>${escapeHtml(track.label)}</strong><b>${level}</b></span>
      <span class="sh-track-bar"><i style="width:${value}%"></i>${STEP_AT.slice(1).map((at) => `<em style="left:${at}%"></em>`).join('')}</span>
    </div>`).join('');
  const fans = s.followers ? `<p class="sh-fans">${iconSvg('keluarga', 'ico')}<span><b>${Math.round(s.followers).toLocaleString('en-MY')}</b> pengikut media sosial</span></p>` : '';
  return group('Hala tuju', `<div class="sh-path">${fates}${bars ? `<div class="sh-tracks">${bars}</div>` : ''}${fans}</div>`, 'Dibentuk oleh pilihan dan aktiviti anda');
}

function careerHtml() {
  const s = life;
  const e = s.edu;
  let html = jailNote(s);
  if (studying(s)) {
    const course = e.stage === 'universiti' ? `<small>${escapeHtml(e.course)}, tahun ${e.year + 1} daripada ${e.years}</small>` : '';
    html += group('Pendidikan', `<div class="sh-box">${iconSvg('sekolah', 'ico sh-box-ico')}<div><strong>${escapeHtml(e.school)}</strong>${course}</div></div>`
      + buttons([
        { label: doneThisYear('study') ? 'Sudah belajar' : 'Rajin belajar', do: 'study', kind: 'btn-primary', off: doneThisYear('study') },
        { label: doneThisYear('club') ? 'Sudah aktif' : e.stage === 'universiti' ? 'Aktif persatuan' : 'Aktif kokurikulum', do: 'club', off: doneThisYear('club') },
      ]));
  }
  html += pathHtml(s);
  if (s.job) {
    html += group('Pekerjaan', `<div class="sh-box">${iconSvg('kerjaya', 'ico sh-box-ico')}<div><strong>${escapeHtml(s.job.title)}</strong><small>${escapeHtml(s.job.org)} · ${s.job.years} tahun</small><small class="sh-pay">${rm(s.job.salary)} sebulan</small></div></div>`
      + buttons([
        { label: doneThisYear('work') ? 'Sudah bekerja keras' : 'Bekerja keras', do: 'work', kind: 'btn-primary', off: doneThisYear('work') },
        { label: 'Letak jawatan', do: 'resign' },
      ]));
  }
  if (s.age < ADULT) {
    html += `<p class="sh-note">Bawah umur 18 tahun. Fokus belajar dulu! Jawatan kosong dan kerja sambilan dibuka bila dewasa.</p>`;
  } else if (s.alive && s.retired && s.age >= 70) {
    html += `<p class="sh-note">Sudah bersara. Masa untuk berehat bersama keluarga.</p>`;
  } else if (s.alive) {
    // Only the posts this age may take, as on the Aktiviti tab: past a post's entry age it is
    // gone from the list. One out of reach for another reason (a degree) stays, with the reason.
    const jobRow = (j) => {
      const block = jobBlock(s, j);
      const mine = s.job?.id === j.id;
      const tried = doneThisYear(`apply:${j.id}`);
      return row({
        pic: iconSvg('kerjaya'),
        title: j.title,
        lines: [escapeHtml(j.org), `<span class="sh-pay">${rm(j.salary)}/bln</span> · ${j.partTime ? 'Separuh masa' : j.degree ? 'Perlu ijazah' : 'Lepasan SPM'}`], // the smarts a post wants is never shown: found out at the interview
        action: mine ? { off: 'Semasa' } : block ? { off: block } : tried ? { off: 'Sudah mohon' } : { label: 'Mohon', do: 'apply', arg: j.id, kind: 'dark' },
      });
    };
    const open = (j) => s.job?.id === j.id || jobBlock(s, j) !== 'Had umur lantikan';
    const fullTime = JOBS.filter((j) => !j.partTime && !j.destiny && open(j));
    const partTime = JOBS.filter((j) => j.partTime && open(j));
    const hasFullTime = s.job && !jobById(s.job.id)?.partTime;
    if (s.edu.stage === 'universiti') html += `<p class="sh-note">Jawatan sepenuh masa dibuka selepas tamat pengajian. Sementara itu, cuba kerja sambilan.</p>`;
    else if (fullTime.length) html += group('Jawatan kosong', fullTime.map(jobRow).join(''), 'Sekali setahun setiap jawatan');
    // Part-time: for a student, someone between jobs, or a pensioner; not over a full-time post.
    if (!hasFullTime && partTime.length) html += group('Kerja sambilan', partTime.map(jobRow).join(''), 'Dari umur 18 tahun');
  }
  const record = [
    ['SPM', e.spm || 'Belum'],
    ['Pengajian tinggi', e.degree ? `${e.course}, ${e.school}` : e.stage === 'universiti' ? 'Sedang belajar' : 'Tiada'],
    e.dekan ? ['Anugerah Dekan', `${e.dekan} kali`] : null,
    s.best ? ['Jawatan tertinggi', jobById(s.best)?.title ?? ''] : null,
    fateLine(s) ? ['Takdir', fateLine(s)] : null,
  ].filter(Boolean);
  html += group('Rekod', `<dl class="sh-facts">${record.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>`);
  return html;
}

function assetsHtml() {
  const s = life;
  const adult = s.age >= ADULT;
  let html = `<div class="sh-worth">
    <span>Nilai bersih</span><b>${rm(netWorth(s))}</b>
    <dl>
      <div><dt>Tunai</dt><dd class="${s.money < 0 ? 'neg' : ''}">${rm(s.money)}</dd></div>
      <div><dt>ASB</dt><dd>${rm(s.asb)}</dd></div>
      <div><dt>KWSP</dt><dd>${rm(s.kwsp)}</dd></div>
      <div><dt>PTPTN</dt><dd class="${s.debt ? 'neg' : ''}">${s.debt ? rm(-s.debt) : 'RM 0'}</dd></div>
    </dl>
    ${s.loan > 0 ? `<p class="sh-worth-loan">Pinjaman kereta/rumah <b class="neg">${rm(-s.loan)}</b> · ansuran ${rm(s.loanPay)} setahun${s.arrears ? ` · <b class="neg">tertunggak ${s.arrears} tahun</b>` : ''}</p>` : ''}
    ${s.akpk ? `<p class="sh-worth-loan">Pelan AKPK <b class="neg">${rm(-s.akpk.owed)}</b> · ${s.akpk.years} tahun lagi</p>` : ''}
    ${s.along ? `<p class="sh-worth-loan">Hutang Ah Long <b class="neg">${rm(-s.along.owed)}</b></p>` : ''}
  </div>`;
  if (s.alive) {
    if (s.bankrupt) html += `<p class="sh-note">Anda <b>muflis</b> sejak umur ${s.bankrupt.since}. Tiada pinjaman, hartanah atau perjalanan ke luar negara; sebahagian gaji ke Jabatan Insolvensi.</p>`;
    else if (s.akpk) html += `<p class="sh-note">Dalam <b>program AKPK</b>: bayaran tahunan dipotong terus, tiada pinjaman baharu sehingga tamat.</p>`;
    else if (s.blacklist) html += `<p class="sh-note">Nama anda dalam senarai <b>CTOS/CCRIS</b>. Bank tolak semua pinjaman sehingga hutang dikurangkan.</p>`;
    html += buttons([
      adult && { label: `Simpan ${rm(1000)} dalam ASB`, do: 'asb', kind: 'btn-primary', off: s.money < 1000 },
      s.asb > 0 && { label: `Keluarkan ASB (${rm(s.asb)})`, do: 'asb-out' },
      // A payment is RM1,000 at most, or what is left (payDebt in life.js): the label says which.
      s.debt > 0 && { label: s.debt > 1000 ? `Bayar PTPTN ${rm(1000)}` : `Langsaikan PTPTN (${rm(s.debt)})`, do: 'debt', off: s.money < Math.min(1000, s.debt) },
      s.along && { label: `Langsaikan Ah Long (${rm(s.along.owed)})`, do: 'along', kind: 'btn-primary', off: s.money < s.along.owed },
      !s.license && s.age >= 17 && { label: doneThisYear('lesen') ? 'Ujian JPJ tahun depan' : `Ambil lesen memandu (${adult ? rm(LICENSE_COST) : 'dibayar keluarga'})`, do: 'license', off: doneThisYear('lesen') || (adult && s.money < LICENSE_COST) },
    ]);
  }
  const owned = [
    ...s.owned.homes.map((h, i) => row({ pic: iconSvg('rumah'), title: h.name, lines: [`Nilai ${rm(h.value)} · Jagaan ${rm(h.upkeep)}/thn`], action: s.alive ? { label: 'Jual', do: 'sell-home', arg: i, kind: 'soft' } : null })),
    ...s.owned.vehicles.map((v, i) => row({ pic: iconSvg('kereta'), title: v.name, lines: [`Nilai ${rm(v.value)} · Jagaan ${rm(v.upkeep)}/thn`], action: s.alive ? { label: 'Jual', do: 'sell-vehicle', arg: i, kind: 'soft' } : null })),
  ];
  if (owned.length) html += group('Milik anda', owned.join(''));
  if (!s.alive) return html;
  // As on the Kerjaya tab: nothing to buy before 18, only a word on when.
  if (!adult) return `${html}<p class="sh-note">Bawah umur 18 tahun. Kenderaan dan hartanah boleh dibeli bila dewasa.</p>`;
  // Cash, or a loan: 10% down, the rest over LOAN_YEARS (a car needs a licence, a loan a job).
  const shop = (list, kind, pic) => list.map((x) => {
    const price = priceOf(s, x);
    const down = Math.round(price * 0.1);
    const noLicence = kind === 'vehicle' && !s.license;
    // Dimmed, with the reason, when the engine would say no (buyBlock in life.js: one rule for both).
    const cash = buyBlock(s, kind, x.id, 'cash');
    const loan = buyBlock(s, kind, x.id, 'loan');
    const acts = noLicence ? [{ off: 'Perlu lesen' }] : [
      { label: 'Tunai', do: `buy-${kind}`, kind: cash ? 'dark dim' : 'dark', why: cash },
      { label: 'Pinjaman', do: `loan-${kind}`, kind: loan ? 'soft dim' : 'soft', why: loan },
    ];
    return `<div class="sh-row">
      <span class="sh-row-pic">${iconSvg(pic)}</span>
      <span class="sh-row-text"><strong>${escapeHtml(x.name)}</strong><small><span class="sh-pay">${rm(price)}</span></small><small>Deposit ${rm(down)}, ${LOAN_YEARS[kind]} tahun</small></span>
      <span class="sh-row-acts">${acts.map((a) => (a.off ? `<span class="sh-row-note">${escapeHtml(a.off)}</span>` : `<button type="button" class="sh-act ${a.kind}" data-do="${a.do}" data-arg="${escapeHtml(x.id)}"${a.why ? ` title="${escapeHtml(a.why)}" aria-label="${escapeHtml(`${a.label}: ${a.why}`)}"` : ''}>${a.label}</button>`)).join('')}</span>
    </div>`;
  }).join('');
  html += group('Kenderaan', shop(VEHICLES, 'vehicle', 'kereta'), s.license ? 'Tunai atau pinjaman bank' : 'Perlu lesen memandu');
  html += group('Hartanah', shop(HOMES, 'home', 'rumah'), s.job && jobById(s.job.id)?.gov ? 'Pinjaman LPPSA untuk penjawat awam' : 'Tunai atau pinjaman bank');
  return html;
}

function personRow(p, actions = []) {
  const bond = p.alive ? `<span class="sh-bond" title="Hubungan"><i style="width:${p.bond}%"></i></span>` : '';
  const gone = isPet(p) ? 'Sudah mati' : honorific(p, life.eth);
  const lines = [`${escapeHtml(p.role)} · ${p.alive ? `${p.age} tahun` : gone}${p.job ? ` · ${escapeHtml(p.job)}` : ''}`];
  // A grown child's own family (life.js childLife): their spouse and the grandchildren.
  if (p.alive && p.spouse) lines.push(`${p.gender === 'L' ? 'Isteri' : 'Suami'}: ${escapeHtml(p.spouse.name)}${p.kids?.length ? ` · ${p.kids.length} anak` : ''}`);
  const acts = p.alive && life.alive ? actions.filter(Boolean) : [];
  const pic = !p.alive ? graveSvg() : isPet(p) ? petSvg(p) : personSvg({ ...p, happy: p.bond >= 40 });
  return `<div class="sh-row sh-person${p.alive ? '' : ' gone'}${isPet(p) ? ' pet' : ''}">
    <span class="sh-row-pic face">${pic}</span>
    <span class="sh-row-text"><strong>${escapeHtml(p.name)}</strong>${lines.map((l) => `<small>${l}</small>`).join('')}${bond}</span>
    ${acts.length ? `<span class="sh-row-acts">${acts.map((a) => (a.off ? `<span class="sh-row-note">${escapeHtml(a.off)}</span>` : `<button type="button" class="sh-act ${a.kind ?? ''}" data-do="${a.do}" data-arg="${escapeHtml(p.id)}">${escapeHtml(a.label)}</button>`)).join('')}</span>` : ''}
  </div>`;
}

function familyHtml() {
  const s = life;
  let html = '';
  const p = partner(s);
  const time = (x) => (doneThisYear(`masa:${x.id}`) ? { off: 'Sudah' } : { label: 'Luang masa', do: 'time', kind: 'soft' });
  // A partner who has died stays in the family list (alive: false), in memory.
  const late = s.family.filter((x) => !x.alive && ['Isteri', 'Suami', 'Kekasih'].includes(x.role));
  const widowed = late.some((x) => x.role !== 'Kekasih');
  if (s.age >= ADULT && s.alive) {
    if (!p) {
      const [head, sub] = widowed
        ? [s.gender === 'P' ? 'Kini bergelar balu' : 'Kini bergelar duda', 'Hidup diteruskan. Cari jodoh baharu bila hati sudah sedia.']
        : s.divorces ? ['Bujang semula?', 'Cari pasangan baharu dan mulakan semula.'] : ['Masih bujang?', 'Cari pasangan dan bina keluarga sendiri.'];
      html += `<div class="sh-love">
        <div><strong>${head}</strong><small>${sub}</small></div>
        <button type="button" class="btn btn-primary" data-do="partner"${doneThisYear('jodoh') ? ' disabled' : ''}>${doneThisYear('jodoh') ? 'Tahun depan' : 'Cari jodoh'}</button>
      </div>`;
    } else {
      const infant = hasInfant(s);
      html += group(p.married ? 'Pasangan' : 'Kekasih', personRow(p, [time(p)]) + buttons([
        !p.married && { label: s.gender === 'L'
          ? (doneThisYear('pinang') ? 'Pinang lagi tahun depan' : `Pinang dan kahwin (${rm(WEDDING_COST)})`)
          : (doneThisYear('pinang') ? 'Ajak lagi tahun depan' : `Ajak kahwin (${rm(WEDDING_COST)})`), do: 'marry', kind: 'btn-primary', off: s.money < WEDDING_COST || doneThisYear('pinang') },
        p.married && { label: infant ? 'Bayi masih kecil' : doneThisYear('anak') ? 'Sudah merancang' : 'Rancang anak', do: 'baby', kind: 'btn-primary', off: infant || doneThisYear('anak') },
        p.married && p.diagnosed && { label: `IVF (${rm(ivfCost(s))})`, do: 'ivf', off: infant || doneThisYear('anak') || s.money < ivfCost(s) },
        p.married && p.diagnosed && { label: doneThisYear('angkat') ? 'Sedang diproses' : `Anak angkat (${rm(ADOPT_COST)})`, do: 'adopt', off: infant || doneThisYear('angkat') || s.money < ADOPT_COST },
        { label: p.married ? `Bercerai (${rm(DIVORCE_COST)})` : 'Putus', do: 'breakup' },
      ]));
    }
  }
  if (!s.alive && p) html += group(p.married ? 'Pasangan' : 'Kekasih', personRow(p));
  if (late.length) html += group('Dalam kenangan', late.map((x) => personRow(x)).join(''));
  const kids = children(s);
  if (kids.length) html += group('Anak-anak', kids.map((k) => personRow(k, [time(k)])).join(''), 'Pewaris legasi');
  const parents = s.family.filter((x) => x.id === 'bapa' || x.id === 'ibu');
  const give = (x) => (s.age < ADULT ? null : doneThisYear(`beri:${x.id}`) ? { off: 'Sudah beri' } : { label: 'Beri RM200', do: 'give', kind: 'soft' });
  html += group('Ibu bapa', parents.map((x) => personRow(x, [time(x), give(x)])).join(''));
  const sibs = s.family.filter((x) => ['Abang', 'Kakak', 'Adik'].includes(x.role));
  if (sibs.length) html += group('Adik-beradik', sibs.map((x) => personRow(x, [time(x)])).join(''));
  const animals = pets(s);
  const play = (x) => (doneThisYear(`masa:${x.id}`) ? { off: 'Sudah' } : { label: 'Main', do: 'time', kind: 'soft' });
  if (animals.length) html += group('Haiwan peliharaan', animals.map((x) => personRow(x, [play(x)])).join(''));
  return html;
}

/**
 * The illnesses the player has, each with treatment at a government or a private hospital. TB
 * or a cancer not yet seen by a doctor shows only its sign, and a visit to name it.
 */
function healthHtml(s) {
  const list = s.conditions ?? [];
  if (!list.length) return '';
  return group('Rekod kesihatan', list.map((c) => {
    const d = diseaseById(c.id);
    if (c.known === false) {
      // A clinic, or a consultant (doktor pakar): dearer, and never misses it. Once a year.
      const seen = doneThisYear(`periksa:${c.id}`);
      const acts = seen ? '<span class="sh-row-note">Sudah diperiksa</span>' : [['klinik', 'Klinik', 'soft'], ['pakar', 'Doktor pakar', 'dark']].map(([where, label, kind]) => {
        const cost = checkCost(s, where);
        return `<button type="button" class="sh-act ${kind}${s.money < cost ? ' dim' : ''}" data-do="checkup" data-arg="${c.id}|${where}">${label}${cost ? ` ${rm(cost)}` : ''}</button>`;
      }).join('');
      return `<div class="sh-row sh-sign">
        <span class="sh-row-pic">${iconSvg('health')}</span>
        <span class="sh-row-text"><strong>Tanda-tanda luar biasa</strong><small>${escapeHtml(signOf(c))}</small><small class="sh-risk">Belum diperiksa doktor</small></span>
        <span class="sh-row-acts">${acts}</span>
      </div>`;
    }
    const cancer = d.id.startsWith('kanser');
    const stage = d.stages ? (d.id === 'tibi' ? `Peringkat ${stageLabel(c)}` : `${stageLabel(c)[0].toUpperCase()}${stageLabel(c).slice(1)} daripada ${d.stages}`) : '';
    const PLACES = { kerajaan: 'Kerajaan', swasta: 'Swasta', pakar: 'Doktor pakar' };
    const acts = c.treated
      ? `<span class="sh-row-note">Dirawat (${PLACES[c.treated]?.toLowerCase() ?? c.treated})</span>`
      : Object.entries(PLACES).map(([where, label]) => {
        const cost = treatCost(d, where);
        return `<button type="button" class="sh-act ${where === 'kerajaan' ? 'soft' : 'dark'}${s.money < cost ? ' dim' : ''}" data-do="treat" data-arg="${c.id}|${where}">${label} ${rm(cost)}</button>`;
      }).join('');
    const lines = [`Sejak umur ${c.since}${stage ? ` · ${stage}` : ''}`, cancer ? 'Kanser: rawat segera' : d.cure ? 'Boleh sembuh dengan rawatan' : 'Penyakit kronik'];
    return `<div class="sh-row">
      <span class="sh-row-pic">${iconSvg('health')}</span>
      <span class="sh-row-text"><strong>${escapeHtml(d.name)}</strong>${lines.map((l) => `<small>${escapeHtml(l)}</small>`).join('')}</span>
      <span class="sh-row-acts">${acts}</span>
    </div>`;
  }).join(''), 'Rawatan sekali setahun');
}

// A habit's level, in words: the numbers stay hidden, and the bill comes years later.
function habitWord(hb, v) {
  const risky = hb.bad ? v >= hb.warn : v < hb.warn / 2;
  const fair = hb.bad ? v >= hb.warn / 2 : v < hb.warn;
  if (hb.bad) return risky ? ['Bahaya', 'bad'] : fair ? ['Berhati-hati', 'mid'] : ['Terkawal', 'good'];
  return risky ? ['Lemah', 'bad'] : fair ? ['Sederhana', 'mid'] : ['Baik', 'good'];
}

/** Pemantau gaya hidup: the five hidden habits as bars, with smoking, the licence and CTOS. */
function lifestyleHtml(s) {
  if (s.age < 12) return '';
  const h = s.habits ?? {};
  const bars = HABITS.map((hb) => {
    const v = Math.max(0, Math.min(100, h[hb.id] ?? 0));
    const [word, tone] = habitWord(hb, v);
    // The level as a bar, and what it means for this habit (a word, coloured).
    return `<div class="sh-habit ${tone}">
      <span class="sh-habit-head"><strong>${escapeHtml(hb.name)}</strong><b>${word}</b></span>
      <span class="sh-habit-bar"><i style="width:${Math.max(4, v)}%"></i><em style="left:${hb.warn}%"></em></span>
    </div>`;
  }).join('');
  const chips = [
    s.smoker ? ['Perokok', 'bad'] : ['Tidak merokok', 'good'],
    s.age >= 17 ? (s.license ? ['Ada lesen memandu', 'good'] : ['Tiada lesen', 'mid']) : null,
    s.age >= ADULT ? (s.blacklist ? ['CTOS/CCRIS: disenarai hitam', 'bad'] : ['CTOS/CCRIS: bersih', 'good']) : null,
    s.will ? ['Wasiat disediakan', 'good'] : null,
    s.bankrupt ? ['Muflis', 'bad'] : null,
    s.akpk ? ['Program AKPK', 'mid'] : null,
    s.along ? ['Hutang Ah Long', 'bad'] : null,
  ].filter(Boolean).map(([t, tone]) => `<span class="sh-chip ${tone}">${t}</span>`).join('');
  return group('Pemantau gaya hidup', `<div class="sh-habits">${bars}<div class="sh-chips">${chips}</div></div>`, 'Kesannya muncul bertahun kemudian');
}

/** The first group's note: once a year, and how far prices have risen since 18. */
function priceNote(s) {
  const pct = Math.round(((1 + PRICE_RISE.by) ** priceSteps(s) - 1) * 100);
  return pct ? `Sekali setahun · harga naik ${pct}%` : 'Sekali setahun';
}

function activitiesHtml() {
  const s = life;
  if (!s.alive) return '<p class="sh-note">Hidup ini sudah berakhir.</p>';
  if (s.jail) return jailNote(s);
  // Grouped by what each is, in name order, with no word on what it does to you: the player
  // finds out (the diary, the stats, the Pemantau gaya hidup), and a temptation sits among the rest.
  // Only what this age can do, as the Kerjaya tab lists no jobs before 18: a child sees a
  // child's year, an elder no futsal. Something still out of reach for another reason (a
  // motorcycle) stays, with that reason.
  const rowsOf = (g) => activitiesFor(s)
    .filter((a) => a.group === g && s.age >= a.min && !(a.max && s.age > a.max))
    .map((a) => ({ a, ...activityText(s, a) }))
    .sort((x, y) => x.name.localeCompare(y.name, 'ms'))
    .map(({ a, name, hint }) => {
      const cost = activityCost(s, a);
      const price = !a.cost ? 'Percuma' : cost ? rm(cost) : 'Dibayar keluarga';
      const block = activityBlock(s, a);
      const done = doneThisYear(`aktiviti:${a.id}`);
      return row({
        cls: `sh-activity${done ? ' done' : ''}`,
        title: name,
        lines: [escapeHtml(hint)],
        extra: `<span class="sh-chips"><span class="sh-price">${price}</span><span class="sh-freq">${escapeHtml(a.freq)}</span></span>`,
        action: block ? { off: block } : done ? { off: '✓ Selesai' } : { label: 'Pergi', do: 'activity', arg: a.id, kind: s.money >= cost ? 'dark' : 'dark dim' },
      });
    }).join('');
  const groups = ACTIVITY_GROUPS.map((g) => [g, rowsOf(g.id)]).filter(([, rows]) => rows);
  return healthHtml(s) + lifestyleHtml(s) + groups.map(([g, rows], i) => group(g.title, rows, i === 0 ? priceNote(s) : '')).join('');
}

// ---------- the overlay: a question, the offer letter, the memorial ----------

function renderOverlay() {
  const s = life;
  const doc = $('#doc');
  const open = ((s.alive && s.pending) || (!s.alive && !peek)) && !holding;
  $('#overlay').hidden = !open;
  // Open, it is the only thing to reach: Tab and a screen reader stay inside it.
  for (const el of $('#screen-game').children) if (el.id !== 'overlay' && el.id !== 'suspense') el.inert = open;
  if (!open) {
    shownDoc = '';
    return;
  }
  // The same question drawn again (after a tap elsewhere) keeps its place; a new one gets the
  // calm (no answer from a double tap) and the focus.
  const key = s.alive ? `${s.age}:${JSON.stringify(s.pending)}:${s.queue?.length ?? 0}` : `mati:${s.gen}:${s.name}`;
  if (key === shownDoc) return;
  shownDoc = key;
  if (!s.alive) {
    doc.className = 'sh-doc memorial';
    doc.innerHTML = memorialHtml(s);
  } else if (s.pending.kind === 'spm') {
    doc.className = 'sh-doc letter';
    doc.innerHTML = offerHtml(s);
  } else {
    doc.className = 'sh-doc event';
    const ev = eventById(s.pending.id);
    doc.innerHTML = `<div class="sh-doc-head"><span>Peristiwa</span><span>Umur ${s.age} · ${yearOf(s)}</span></div>
      <h2 id="doc-title">${escapeHtml(eventTitle(s, ev))}</h2>
      <p>${rich(eventText(s, ev))}</p>
      <div class="sh-choices">${pendingChoices(s).map((c, i) => `<button type="button" class="sh-choice" data-choose="${i}">${escapeHtml(c.label)}</button>`).join('')}</div>`;
  }
  settle();
  requestAnimationFrame(() => doc.querySelector('button')?.focus({ preventScroll: true }));
}

function offerHtml(s) {
  const p = s.pending;
  const course = COURSES.find((c) => c.id === p.course);
  const priv = p.private && COURSES.find((c) => c.id === p.private.course);
  const pra = p.pra && COURSES.find((c) => c.id === p.pra.course);
  const b = (x) => `<b>${escapeHtml(x)}</b>`;
  const lines = [];
  // The public university, through UPU.
  if (course && p.rejected && p.near) lines.push(`Hampir! Anda <b>calon simpanan pertama</b> ${b(p.campus)} untuk ${b(course.name)}, tetapi tempat sudah penuh. Rayuan anda ada peluang lebih baik.`);
  else if (course && p.rejected) lines.push(`Maaf, permohonan UPU anda ke ${b(p.campus)} untuk ${b(course.name)} <b>tidak berjaya</b>: ${escapeHtml(p.why || 'universiti awam sukar tanpa banyak A dan B')}. Anda boleh buat rayuan.`);
  else if (course && p.appealed) lines.push(`Rayuan anda berjaya! ${b(p.campus)} menawarkan tempat untuk program ${b(course.name)}.`);
  else if (course) lines.push(`Tahniah! Berdasarkan keputusan SPM anda, anda ditawarkan tempat di ${b(p.campus)} untuk program ${b(course.name)}.`);
  else if (p.appealed) lines.push(`Rayuan UPU anda ke ${b(p.campus)} ditolak.`);
  else if (priv || pra) lines.push('Keputusan anda belum cukup untuk universiti awam.');
  // The rest that is open.
  if (priv) lines.push(`${b(p.private.campus)} menawarkan ${b(priv.name)}.`);
  else if (p.privateWhy) lines.push(`Permohonan ke universiti swasta tidak berjaya: ${escapeHtml(p.privateWhy)}.`);
  if (pra) lines.push(`Dengan kredit Bahasa Melayu dan Matematik serta lulus Sejarah, anda juga layak ke ${b('Program Pra-Diploma')} di ${b(p.pra.campus)}: setahun asas, kemudian ${b(pra.name)}.`);
  if (!lines.length && uniOpen(s.edu) && !degreeBasics(s.edu)) lines.push('Ijazah perlukan 3 kredit termasuk Bahasa Melayu, serta lulus Sejarah; diploma dan Pra-Diploma juga kredit Matematik. Keputusan anda belum melayakkan anda ke mana-mana program.');
  if (!lines.length && uniOpen(s.edu) && !diplomaBasics(s.edu)) lines.push('Diploma dan Pra-Diploma perlukan 3 kredit termasuk Bahasa Melayu serta lulus Sejarah. Keputusan anda belum melayakkan anda ke mana-mana program.');
  if (!lines.length) lines.push(`Universiti perlukan sekurang-kurangnya ${UNI_CREDITS} kredit (C ke atas). Keputusan anda belum melayakkan anda ke mana-mana program.`);
  lines.push(pendingChoices(s).length > 1 ? 'Apa pilihan anda?' : 'Masa untuk mencari rezeki!');
  const body = lines.join(' ');
  const grades = s.edu.grades ?? [];
  const slip = grades.length
    ? `<ul class="sh-slip">${grades.map(([sub, g]) => `<li><span>${escapeHtml(sub)}</span><b class="${g.startsWith('A') ? 'a' : g === 'G' ? 'g' : ''}">${escapeHtml(g)}</b></li>`).join('')}</ul>`
    : '';
  return `<div class="sh-doc-head"><span>Surat Tawaran</span><span>${yearOf(s)}</span></div>
    <h2 id="doc-title">Keputusan SPM: ${escapeHtml(s.edu.spm)}</h2>
    ${slip}
    <p>${body}</p>
    <div class="sh-choices">${pendingChoices(s).map((c, i) => `<button type="button" class="sh-choice" data-choose="${i}"><b>${escapeHtml(c.label)}</b><small>${escapeHtml(c.hint)}</small></button>`).join('')}</div>`;
}

const num = (n) => Math.round(n).toLocaleString('en-MY');

/** The life's points, part by part, the generation's multiplier, and the family's total so far. */
function scoreHtml(s) {
  const sc = s.score;
  if (!sc) return '';
  const rows = sc.old ? '' : `<ul class="sh-score-parts">
      ${sc.parts.map(([k, v]) => `<li${v < 0 ? ' class="neg"' : ''}><span>${k}</span><b>${v < 0 ? '−' : ''}${num(Math.abs(v))}</b></li>`).join('')}
      ${sc.times > 1 ? `<li class="mult"><span>Legasi generasi ${s.gen}</span><b>× ${sc.times.toLocaleString('en-MY')}</b></li>` : ''}
    </ul>`;
  const family = (s.legacy ?? 0) + sc.total;
  return `<section class="sh-score">
    <div class="sh-score-head"><span>Markah hidup</span><b>${num(sc.total)}</b></div>
    ${rows}
    ${s.gen > 1 ? `<p class="sh-score-legacy">Legasi keluarga: <b>${num(family)}</b> mata dalam ${s.gen} generasi</p>` : ''}
    <p class="sh-score-send" id="score-send">${submitHtml(s)}</p>
  </section>`;
}

function memorialHtml(s) {
  const best = jobById(s.best)?.title;
  const kids = heirs(s);
  const share = kids.length ? Math.round(estate(s) / kids.length) : 0;
  const facts = [
    ['Punca', s.cause],
    ['Pendidikan', s.edu.degree ? s.edu.course : s.edu.spm ? `SPM ${s.edu.spm}` : 'Tiada'],
    ['Kerjaya tertinggi', best ?? 'Tiada'],
    ['Anak', kids.length ? `${children(s).length} orang` : 'Tiada'],
    ['Harta pusaka', rm(estate(s))],
    fateLine(s) ? ['Takdir', fateLine(s)] : null,
    ['Dikenang sebagai', legacyWord(s)],
  ].filter(Boolean);
  return `<div class="sh-doc-head"><span>Kenangan Hidup</span><span>Generasi ${s.gen}</span></div>
    <div class="sh-grave">${graveSvg()}</div>
    <h2 id="doc-title"><small class="sh-honor">${honorific(s)}${honorTitle(s) ? ` ${honorTitle(s)}` : ''}</small>${escapeHtml(s.name)}</h2>
    <p class="sh-years">${s.born} – ${yearOf(s)} · ${s.age} tahun</p>
    <dl class="sh-facts">${facts.map(([k, v]) => `<div${k === 'Dikenang sebagai' ? ' class="wide"' : ''}><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
    ${scoreHtml(s)}
    ${kids.length ? `<p class="sh-heir-note">Sambung legasi keluarga sebagai:</p>
      <div class="sh-choices">${kids.map((k) => `<button type="button" class="sh-choice heir" data-heir="${escapeHtml(k.id)}">
        <span class="sh-heir-pic">${personSvg(k)}</span>
        <span><b>${escapeHtml(k.name)}</b><small>${k.age} tahun${k.spouse ? ` · berkahwin${k.kids?.length ? `, ${k.kids.length} anak` : ''}` : ''} · warisan ${rm(share)}</small></span></button>`).join('')}</div>` : '<p class="sh-heir-note">Tiada anak untuk menyambung legasi.</p>'}
    <div class="sh-doc-actions">
      <button type="button" class="btn btn-ghost" data-peek>Baca diari</button>
      <button type="button" class="btn ${kids.length ? 'btn-ghost' : 'btn-primary'}" data-new>Hidup baharu</button>
    </div>`;
}

// ---------- doing things ----------

/** Actions that can't be taken back: the button asks "Pasti?" and waits for a second tap. */
const CONFIRM = new Set(['resign', 'breakup', 'sell-home', 'sell-vehicle']);
const CONFIRM_MS = 3000;

/** True on the second tap (after the calm, within CONFIRM_MS); the first arms the button. */
function confirmed(b) {
  const at = Number(b.dataset.armed ?? 0);
  const now = performance.now();
  if (at && now - at > CALM_MS && now - at < CONFIRM_MS) return true;
  if (at && now - at <= CALM_MS) return false; // a double tap: still only armed
  const label = b.dataset.label ?? b.textContent;
  b.dataset.label = label;
  b.dataset.armed = String(now);
  b.textContent = 'Pasti?';
  b.setAttribute('aria-label', `${label}: ketik sekali lagi untuk sahkan`);
  b.classList.add('armed');
  playSound('no');
  setTimeout(() => {
    if (b.dataset.armed !== String(now)) return;
    delete b.dataset.armed;
    b.textContent = label;
    b.removeAttribute('aria-label');
    b.classList.remove('armed');
  }, CONFIRM_MS);
  return false;
}

const ACTIONS = {
  study: () => study(life, rng),
  club: () => club(life, rng),
  work: () => workHard(life, rng),
  resign: () => resign(life),
  apply: (id) => applyJob(life, id, rng),
  asb: () => saveAsb(life),
  'asb-out': () => takeAsb(life),
  debt: () => payDebt(life),
  along: () => payAlong(life),
  'buy-vehicle': (id) => buy(life, 'vehicle', id),
  'buy-home': (id) => buy(life, 'home', id),
  'sell-vehicle': (i) => sell(life, 'vehicle', Number(i)),
  'sell-home': (i) => sell(life, 'home', Number(i)),
  'loan-vehicle': (id) => buyOnLoan(life, 'vehicle', id),
  'loan-home': (id) => buyOnLoan(life, 'home', id),
  license: () => takeLicense(life, rng),
  partner: () => findPartner(life, rng),
  marry: () => marry(life, rng),
  breakup: () => breakUp(life),
  baby: () => haveBaby(life, rng),
  ivf: () => tryIvf(life, rng),
  adopt: () => adopt(life, rng),
  time: (id) => spendTime(life, id, rng),
  give: (id) => giveMoney(life, id),
  activity: (id) => activity(life, id, rng),
  treat: (arg) => treat(life, ...String(arg).split('|')),
  checkup: (arg) => {
    const [id, where] = String(arg).split('|');
    return checkUp(life, id, rng, where);
  },
};

// ---------- tension: a result awaited, health near its end ----------

/** What a player waits for after these actions (when they come to a result, not a refusal). */
const SUSPENSE = {
  apply: () => 'Menunggu keputusan temu duga',
  license: () => 'Menunggu keputusan ujian JPJ',
  partner: () => 'Mencari jodoh',
  marry: () => 'Menunggu jawapan',
  baby: () => 'Menunggu berita',
  ivf: () => 'Menunggu keputusan IVF',
  adopt: () => 'Menunggu jawapan JKM',
  checkup: () => 'Menunggu keputusan ujian',
  activity: (id) => ({ ekor: 'Menunggu keputusan cabutan 4D', judi: 'Menunggu putaran terakhir' })[id],
};

/**
 * A short pause before a result: a card that says what is awaited and a drum roll, then
 * `then` shows it. No other tap meanwhile; with reduced motion, a shorter wait.
 */
function suspense(text, then) {
  busy = true;
  if (holding) $('#overlay').hidden = true;
  $('#suspense-text').textContent = `${text}…`;
  $('#suspense').hidden = false;
  playSound('drumroll');
  setTimeout(() => {
    $('#suspense').hidden = true;
    busy = false;
    // Gone back home meanwhile (the back button): the result is saved, and shown on return.
    if (!onGame()) {
      holding = false;
      endIfDead();
      return;
    }
    then();
  }, calm() ? 600 : 1400);
}

const onGame = () => location.hash.replace(/^#\/?/, '') === 'hidup';

/** Health under 20%: the screen beats red (hidup.css), and a heartbeat after each year. */
const critical = () => Boolean(life?.alive && life.stats.health < 20);
function heartbeat() {
  if (critical()) setTimeout(() => playSound('heartbeat'), 900);
}

function act(name, arg) {
  if (!life?.alive || life.pending || busy) return;
  if (life.jail) {
    appsWargaHaptic('notification', 'warning');
    return toast(`${JAILED}: baki hukuman ${life.jail} tahun.`);
  }
  const before = life.log.length;
  const r = ACTIONS[name]?.(arg);
  if (!r) return;
  save();
  const reveal = () => {
    appsWargaHaptic(r.ok ? 'selection' : 'notification', r.ok ? undefined : 'warning');
    toast(r.msg);
    hear(before, { died: endIfDead(), fallback: r.ok ? 'ok' : 'no' });
    refresh();
    refocus(name, arg);
  };
  // A result worth the wait wrote to the diary; a refusal (no money, too young) did not.
  const wait = SUSPENSE[name]?.(arg);
  if (wait && life.log.length > before) suspense(wait, reveal);
  else reveal();
}

/** After an action, the focus goes back to its button (or the panel): not lost to the page. */
function refocus(name, arg) {
  if (!$('#overlay').hidden) return; // a question came: it has the focus
  const same = [...$('#panel').querySelectorAll('[data-do]')]
    .find((b) => b.dataset.do === name && (arg == null || b.dataset.arg === String(arg)));
  (same ?? $('#panel')).focus({ preventScroll: true });
}

function nextYear() {
  if (!life || busy) return;
  if (!life.alive) {
    peek = false;
    return renderOverlay();
  }
  if (life.pending) return renderOverlay();
  const before = life.log.length;
  ageUp(life, rng);
  save();
  playSound('page');
  appsWargaHaptic('selection');
  tab = 'hidup';
  tearPage();
  // The SPM slip: opened after a pause, like a real one.
  if (life.pending?.kind === 'spm') {
    holding = true;
    renderGame();
    return suspense('Membuka slip keputusan SPM', () => {
      holding = false;
      hear(before);
      renderOverlay();
    });
  }
  hear(before, { died: endIfDead() });
  heartbeat();
  renderGame();
}

/** The calendar page flying off (the old year), unless motion is reduced. */
function tearPage() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cal = $('.sh-cal');
  const torn = cal.cloneNode(true);
  torn.classList.add('torn');
  torn.removeAttribute('id');
  for (const el of torn.querySelectorAll('[id]')) el.removeAttribute('id');
  cal.after(torn);
  torn.addEventListener('animationend', () => torn.remove());
}

function answer(i) {
  if (!life?.pending || busy) return;
  const appeal = life.pending.kind === 'spm' && pendingChoices(life)[i]?.id === 'rayuan';
  const before = life.log.length;
  choose(life, i, rng);
  save();
  const reveal = () => {
    hear(before, { died: endIfDead(), fallback: 'choose' });
    tab = 'hidup';
    renderGame();
    // Answered, and no other question: the next step is the next year.
    if ($('#overlay').hidden) requestAnimationFrame(() => $('#btn-next').focus({ preventScroll: true }));
  };
  if (!appeal) return reveal();
  // A UPU appeal: its answer is awaited too.
  holding = true;
  suspense('Menunggu keputusan rayuan UPU', () => {
    holding = false;
    reveal();
  });
}

function takeOver(id) {
  const next = continueAs(life, id, rng, yearOf(life)); // the child's story goes on from the year of the death
  if (!next) return;
  playSound('heir');
  // The heir's clock starts now, with the time spent on the memorial choosing them (tick): the
  // family was being played, and a short heir life still has its seconds for the hub.
  next.playMs = (next.playMs ?? 0) + (life.afterMs ?? 0);
  next.lineId = life.lineId ?? uuid(); // the same family for the hub's points check
  life = next;
  peek = false;
  lastTap = Date.now();
  tab = 'hidup';
  save();
  recordProgress();
  renderGame();
}

// ---------- a new life ----------

function openNewLife() {
  $('#nf-warn').hidden = !life?.alive;
  $('#nf-name').value = '';
  $('#dlg-new').showModal();
}

function startLife(opts) {
  $('#dlg-new').close();
  life = newLife(rng, { ...opts, year: new Date().getFullYear() });
  life.lineId = uuid(); // a new family: its lives go to the hub as one chain
  playSound('birth');
  peek = false;
  lastTap = Date.now(); // the clock starts with the life, as for an heir
  tab = 'hidup';
  save();
  recordProgress();
  go('hidup', document.body.dataset.screen === 'game');
}

function fillForm() {
  const eth = $('#nf-eth');
  eth.innerHTML = ETHNICITIES.map((e) => `<option value="${e.id}">${escapeHtml(e.name)}</option>`).join('');
  const st = $('#nf-state');
  st.innerHTML = STATES.map((s) => `<option>${escapeHtml(s)}</option>`).join('');
  for (const sel of document.querySelectorAll('#new-form select')) enhanceSelect(sel);
}

// ---------- wiring ----------

function init() {
  initFromArked();
  initAppsWarga();
  syncShared([gameKey(GAME_ID)]);
  initProfile({ changed: () => flushRounds() });
  life = load();
  queueOldRound(life);
  renderSound();
  // Browsers let a page make sound only after a tap or key press.
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, unlockSound, true);
  $('#set-sound').addEventListener('click', () => {
    localStorage.setItem(SOUND_KEY, soundOn() ? 'off' : 'on');
    renderSound();
    playSound('ok');
  });

  $('#btn-hub').addEventListener('click', backToArked);
  $('#btn-close-app').addEventListener('click', closeMiniApp);
  for (const b of ['#btn-help', '#btn-help-2']) $(b).addEventListener('click', () => $('#dlg-help').showModal());
  $('#help-close').addEventListener('click', () => $('#dlg-help').close());
  $('#btn-version').addEventListener('click', () => {
    $('#btn-version').disabled = true;
    toast('Memuat semula…');
    hardReload();
  });

  $('#btn-continue').addEventListener('click', () => {
    peek = false;
    recordProgress();
    go('hidup');
  });
  $('#btn-new').addEventListener('click', openNewLife);
  $('#btn-board').addEventListener('click', () => go('papan'));
  $('#btn-board-back').addEventListener('click', () => go(''));
  // Play time: the gaps between taps on the game, away time (a hidden page, a long pause) left out.
  for (const ev of ['pointerdown', 'keydown']) $('#screen-game').addEventListener(ev, tick, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) lastTap = 0; });
  $('#btn-home').addEventListener('click', () => go(''));
  $('#btn-next').addEventListener('click', nextYear);

  fillForm();
  $('#new-random').addEventListener('click', () => startLife({}));
  $('#nf-cancel').addEventListener('click', () => $('#dlg-new').close());
  $('#new-form').addEventListener('submit', (e) => {
    e.preventDefault();
    startLife({
      name: $('#nf-name').value,
      gender: $('#nf-gender').value,
      eth: $('#nf-eth').value,
      state: $('#nf-state').value,
      cls: $('#nf-cls').value,
    });
  });

  for (const b of document.querySelectorAll('.sh-tabs [data-tab]')) {
    b.addEventListener('click', () => {
      if (b.dataset.tab === tab) return;
      const keys = Object.keys(TABS);
      const dir = Math.sign(keys.indexOf(b.dataset.tab) - keys.indexOf(tab));
      tab = b.dataset.tab;
      playSound('tab');
      renderTabs();
      renderPanel();
      if (tab !== 'hidup') $('#panel').scrollTop = 0;
      // The new page comes in from the side the pill moved to.
      if (!calm()) {
        $('#panel').animate(
          [{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }],
          { duration: 260, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' },
        );
      }
    });
  }
  $('#panel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled || settling()) return;
    if (CONFIRM.has(b.dataset.do) && !confirmed(b)) return;
    act(b.dataset.do, b.dataset.arg);
  });
  $('#doc').addEventListener('click', (e) => {
    const c = e.target.closest('[data-choose]');
    if (c) return settling() ? undefined : answer(Number(c.dataset.choose));
    const h = e.target.closest('[data-heir]');
    if (h) return settling() ? undefined : takeOver(h.dataset.heir);
    if (e.target.closest('[data-peek]')) {
      peek = true;
      tab = 'hidup';
      return renderGame();
    }
    if (e.target.closest('[data-new]')) openNewLife();
    if (e.target.closest('[data-board]')) go('papan');
    if (e.target.closest('[data-resend]')) flushRounds();
    if (e.target.closest('[data-profile]')) withProfile(flushRounds);
  });

  if (new URLSearchParams(location.search).has('debug')) {
    window.__sh = { get life() { return life; }, set life(v) { life = v; save(); route(); }, ethnicity };
  }

  window.addEventListener('hashchange', route);
  route();
  // Rounds not yet on the Papan Markah (no profile, no connection, the page closed mid-send):
  // now, and again when the connection comes back.
  flushRounds();
  window.addEventListener('online', () => flushRounds());
  requestAnimationFrame(() => notifyAppReady());
}

init();
