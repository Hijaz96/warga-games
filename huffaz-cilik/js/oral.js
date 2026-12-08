// Huffaz Cilik's oral test (Ujian Lisan): choosing the ayat, listening to the recitation (speech
// recognition, recite.js) or Semak Sendiri, the words lighting up as they are recited, and the
// marks. The class it happens in (the screens, the teacher, the bubble) is main.js's: initOral()
// hands it over.
import { gradeFor, oralPercent, updateSurah, updateStreak } from './rules.js';
import { surahOf, nameOf } from './bank.js';
import { BASMALAH } from './juz30.js';
import { words, tokenize, align } from './arabic.js';
import { LINES } from './lines.js';
import { rosette, stars, ICONS } from './art.js';
import { setQuiet, unlockSound, play as playSound } from './sound.js';
import { playAyah, playAyat, stopAll, qariAvailable } from './qari.js';
import { createReciter, speechEngine } from './recite.js';
import { $, h, button, arabic, svgInto, toast, line, ayahOf } from './ui.js';
import { K, storeGet, storeSet, settings, saveSetting, progress } from './store.js';
import { todayKL } from '../../shared/rng.js';
import { appsWargaHaptic } from '../../shared/appswarga.js';
import { enhanceSelect, refreshSelect } from '../../shared/select.js';

/**
 * Where a failed voice check is remembered, per engine (recite.js speechEngine): the browser's
 * (Vivaldi, Brave, Opera…: no speech service) apart from AppsWarga's (no Arabic on the phone), so
 * an iPhone whose web view once failed still tries AppsWarga's own recognition.
 */
const offKey = (engine) => (engine === 'bridge' ? 'bridgeSpeechOff' : 'speechOff');

/** Whether to check by voice: something can listen, and it hasn't already failed here. */
const speechSupported = () => {
  const engine = speechEngine();
  return Boolean(engine) && !settings()[offKey(engine)];
};

/** Inside AppsWarga, listening through the phone's own recognition. */
const inApp = () => speechEngine() === 'bridge';

/** main.js's class: { show(screen), mountStage(screen), caption(text), teacher, bubble }. */
let ctx = null;
let oral = null; // the oral test under way

export function initOral(classroom) {
  ctx = classroom;
}

/** The test under way (for ?debug). */
export const currentOral = () => oral;

/** The page went out of sight or the app was put away: stop listening (the player starts again). */
export function pauseListening() {
  if (!oral?.reciter?.running) return;
  oral.reciter.stop();
  renderMic();
}

const CHUNK = 10;

export function renderOral(no) {
  ctx.show('oral');
  ctx.mountStage('oral');
  leaveOral();
  const s = surahOf(no);
  $('#oral-title').textContent = `Lisan · ${nameOf(no)}`;
  $('#oral-sub').textContent = `${s.ayat.length} ayat`;
  $('#oral-setup').hidden = false;
  $('#oral-run').hidden = true;
  ctx.caption('Ujian Lisan');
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
  // The games' own dropdown (a bottom sheet), as in the profile; its button shows the first range.
  enhanceSelect(select);
  refreshSelect(select);
  $('#oral-range-field').hidden = ranges.length === 1;
  setOralMode('ingat');
  $('#oral-mode').querySelector('[data-mode="sambung"]').hidden = s.ayat.length < 2;
  renderOralNote(no);
  $('#oral-start').onclick = () => startOralFrom(no);
  ctx.teacher.pose('idle');
  ctx.bubble.say(line(LINES.lisanMula));
}

/** Under the choice of ayat: how the recitation will be checked, and why when not by voice. */
function renderOralNote(no) {
  const note = $('#oral-note');
  const engine = speechEngine();
  if (speechSupported()) {
    note.textContent = engine === 'bridge'
      ? 'Semakan suara (beta) guna pengecaman suara telefon anda: menyemak perkataan dan susunan, bukan tajwid. Jika tersilap tanda, anda boleh betulkan selepas tamat.'
      : 'Semakan suara (beta): menyemak perkataan dan susunan, bukan tajwid. Jika tersilap tanda, anda boleh betulkan selepas tamat.';
    return;
  }
  if (!engine) {
    note.textContent = window.appswarga?.ready
      ? 'Kemas kini AppsWarga untuk semakan suara. Buat masa ini anda akan Semak Sendiri.'
      : 'Pelayar ini tiada pengecaman suara, jadi anda akan Semak Sendiri. Untuk semakan suara, buka dalam Chrome, Edge atau Safari.';
    return;
  }
  // It can listen, but it failed here before: say so, and let them try again.
  note.replaceChildren(
    engine === 'bridge'
      ? 'Semakan suara tidak tersedia pada telefon ini (pengecaman suara bahasa Arab tiada), jadi anda akan Semak Sendiri. '
      : 'Semakan suara tidak tersedia dalam pelayar ini (seperti Vivaldi, Brave atau Opera), jadi anda akan Semak Sendiri. Untuk semakan suara, buka dalam Chrome, Edge atau Safari. ',
    button('hc-oral-retry', 'Cuba semakan suara lagi', () => {
      saveSetting({ [offKey(engine)]: false });
      renderOralNote(no);
    }),
  );
}

/** Why the voice check stopped, for the toast (the test goes on in Semak Sendiri): in a browser… */
const SPEECH_FAILED = {
  service: 'Pelayar ini tidak dapat menyemak suara (cuba Chrome, Edge atau Safari). Beralih ke Semak Sendiri.',
  'language-not-supported': 'Pelayar ini tidak dapat mengecam bahasa Arab. Beralih ke Semak Sendiri.',
  network: 'Semakan suara perlukan internet. Beralih ke Semak Sendiri.',
  denied: 'Mikrofon disekat: benarkan dalam tetapan pelayar (Mac: Tetapan Sistem › Privasi › Mikrofon). Beralih ke Semak Sendiri.',
};

/** … and inside AppsWarga (the phone's own recognition). */
const SPEECH_FAILED_APP = {
  service: 'Telefon ini tidak dapat menyemak suara. Beralih ke Semak Sendiri.',
  'language-not-supported': 'Telefon ini tidak dapat mengecam bahasa Arab. Beralih ke Semak Sendiri.',
  'not-enabled': 'Semakan suara belum dibuka dalam AppsWarga. Beralih ke Semak Sendiri.',
  denied: 'Mikrofon disekat: benarkan Mikrofon (dan Pengecaman Pertuturan pada iPhone) untuk AppsWarga dalam Tetapan telefon. Beralih ke Semak Sendiri.',
};

export function setOralMode(mode) {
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
    ctx.bubble.say(line(LINES.lisanSambung));
    setQuiet(true);
    playAyah(no, cue).catch(() => {}).finally(() => setQuiet(false));
  } else ctx.bubble.say(line(method === 'self' ? LINES.sendiri : LINES.lisanMula));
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

export function micPressed() {
  const o = oral;
  if (!o || o.done) return;
  unlockSound();
  if (o.method === 'self') {
    if (!o.revealed) {
      // Recited from memory: now open the ayat, and mark what slipped.
      o.revealed = true;
      o.base.status = o.base.status.map((s) => s ?? 'ok');
      ctx.bubble.say('Ketik perkataan yang tersilap atau tertinggal. Ketik lagi untuk "dibantu".');
      renderOralWords();
      renderMic();
      return;
    }
    return finishOral();
  }
  if (o.reciter?.running) {
    o.reciter.stop();
    renderMic();
    ctx.teacher.pose('idle');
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
      // Every error ends the voice check (a silence or an abort never comes here): the test goes on
      // in Semak Sendiri. A browser with no speech service is remembered, so it isn't tried again.
      if (code) {
        if (code === 'service' || code === 'language-not-supported') saveSetting({ [offKey(speechEngine())]: true });
        toast((inApp() ? SPEECH_FAILED_APP : SPEECH_FAILED)[code] ?? 'Mikrofon tidak dapat digunakan. Beralih ke Semak Sendiri.');
        o.method = 'self';
        o.view = null; // what was only being heard is no longer shown: the player marks it now
        clearInterval(o.timer);
        renderOralWords();
        renderMic();
        ctx.bubble.say(line(LINES.sendiri));
      }
    },
  });
  playSound('mic');
  o.reciter.start();
  o.lastProgress = performance.now();
  ctx.teacher.pose('listen');
  ctx.bubble.say(line(LINES.lisanDengar));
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
    ctx.bubble.say(line(LINES.lisanBantu), { extra: arabic('span', `${[...w].slice(0, 2).join('')}…`) });
  }
}

/** Bantu: shows the next word, which counts half. */
export function helpWord() {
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

export async function finishOral() {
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
  // Speech recognition mishears recitation now and then: the player may put its marks right.
  const fix = o.method === 'ai' && pct < 100
    ? button('btn btn-link', 'Mungkin betul? Semak sendiri', () => correctOral(o))
    : null;
  const parts = [starRow, score, legend];
  if (qariAvailable()) {
    const listen = button('hc-listen', null, () => {
      setQuiet(true);
      playAyat(o.no, o.ayat).catch(() => toast('Tidak dapat memainkan bacaan.')).finally(() => setQuiet(false));
    });
    listen.append(svgInto(h('span'), ICONS.speaker), 'Dengar bacaan qari');
    parts.push(listen);
  }
  parts.push(h('p', 'hc-oral-note', o.method === 'ai' ? 'Semakan suara (beta): perkataan dan susunan, bukan tajwid.' : 'Semakan hafazan (perkataan dan susunan), bukan tajwid.'));
  if (fix) parts.push(fix);
  parts.push(actions);
  res.replaceChildren(...parts);
  ctx.teacher.pose('idle');
  if (grade.key === 'mumtaz') {
    ctx.teacher.gesture('cheer');
    playSound('cheer');
  } else if (grade.key === 'ulang') ctx.teacher.gesture('shake');
  else {
    ctx.teacher.gesture('nod');
    playSound('end');
  }
  ctx.bubble.say(line(LINES.tamat[grade.key]));
  appsWargaHaptic('notification', pct >= 50 ? 'success' : 'warning');
}

/**
 * After a voice check: the words open for Semak Sendiri, with the marks speech recognition gave,
 * for the player to put right; Selesai marks the test again (progress keeps each ayah's best).
 */
function correctOral(o) {
  if (oral !== o || !o.done) return;
  o.method = 'self';
  o.revealed = true;
  o.done = false;
  o.finishing = false;
  $('#oral-result').hidden = true;
  $('#oral-controls').hidden = false;
  renderOralWords();
  renderMic();
  ctx.bubble.say('Ketik perkataan yang sebenarnya betul (atau tersilap). Ketik lagi untuk "dibantu".');
}

export function leaveOral() {
  const o = oral;
  if (!o) return;
  o.reciter?.dispose(); // nothing it hears later reaches another test
  clearInterval(o.timer);
  stopAll();
  oral = null;
}
