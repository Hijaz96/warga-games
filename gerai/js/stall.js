// Gerai Siswa: the stall on the page. Builds the counter's four places, the stations and the tray
// once, then brings them up to date from the game each frame, touching only what changed.
import { SLOTS, STATIONS, ITEMS, BATCH, KINDS, LEVELS, menuAt, patienceLeft, secondsLeft, matches, trayEmpty } from './rules.js';
import { itemSvg, customerSvg } from './art.js';

const $ = (sel) => document.querySelector(sel);

/** Keyboard keys for the stations (main.js reads them too); the counter's places are 1–4. */
export const KEYS = { nasi: 'N', telur: 'T', rendang: 'R', ayam: 'A', teh: 'H', sirap: 'S' };

function h(tag, className, html) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (html != null) e.innerHTML = html;
  return e;
}

/** An order (or a tray) in words: "Nasi lemak dengan telur dan rendang, teh tarik". */
export function describe(order) {
  const parts = [];
  if (order.nasi) {
    const lauk = order.lauk.map((k) => ITEMS[k].name.toLowerCase());
    parts.push(lauk.length ? `Nasi lemak dengan ${lauk.join(' dan ')}` : 'Nasi lemak kosong');
  }
  if (order.air) parts.push(parts.length ? ITEMS[order.air].name.toLowerCase() : ITEMS[order.air].name);
  return parts.join(', ');
}

/** The pictures of an order: the plate and the drink on top, the lauk under them. */
function orderArt(order) {
  const top = [order.nasi && itemSvg('nasi'), order.air && itemSvg(order.air)].filter(Boolean).join('');
  const lauk = order.lauk.map(itemSvg).join('');
  return `<span class="gr-o-top">${top}</span>${lauk ? `<span class="gr-o-lauk">${lauk}</span>` : ''}`;
}

const moodOf = (left) => (left > 0.5 ? 'ok' : left > 0.25 ? 'worried' : 'angry');

/** Builds the counter, the stations and the bin, and wires their taps. */
export function buildStall({ onServe, onStation, onBin }) {
  $('#counter').replaceChildren(...Array.from({ length: SLOTS }, (_, i) => {
    const b = h('button', 'gr-slot empty', `
      <span class="gr-bubble"></span>
      <span class="gr-person"></span>
      <span class="gr-patience"><i></i><b class="gr-secs"></b></span>
      <span class="gr-kind"></span>
      <kbd>${i + 1}</kbd>`);
    b.type = 'button';
    b.dataset.slot = String(i);
    b.dataset.key = `slot:${i}`;
    b.addEventListener('click', () => onServe(i));
    return b;
  }));
  $('#stations').replaceChildren(...STATIONS.map((k) => {
    const b = h('button', `gr-station gr-st-${k}`, `
      ${itemSvg(k)}
      <span class="gr-st-name">${ITEMS[k].name}</span>
      ${k in BATCH ? '<span class="gr-st-stock"></span><span class="gr-st-cook"><i></i></span>' : ''}
      <span class="gr-st-lock"></span>
      <kbd>${KEYS[k]}</kbd>`);
    b.type = 'button';
    b.dataset.key = k;
    b.addEventListener('click', () => onStation(k));
    return b;
  }));
  $('#btn-bin').addEventListener('click', onBin);
}

/** Forgets what was drawn, so the next render redraws everything (a new round). */
export function resetStall() {
  for (const el of document.querySelectorAll('#counter .gr-slot, #stations .gr-station, #tray')) {
    delete el.dataset.locked;
    delete el.dataset.id;
    delete el.dataset.mood;
    delete el.dataset.state;
    delete el.dataset.tray;
  }
}

function renderSlot(el, c, tray) {
  const id = c ? String(c.id) : '';
  if (el.dataset.id !== id) {
    el.dataset.id = id;
    el.classList.toggle('empty', !c);
    el.classList.remove('enter');
    if (c) {
      void el.offsetWidth; // restart the walk-in
      el.classList.add('enter');
    }
    el.querySelector('.gr-bubble').innerHTML = c ? orderArt(c.order) : '';
    // A scammer passes for an ordinary customer (only the dark glasses give them away).
    el.querySelector('.gr-kind').textContent = c ? (c.trait === 'baran' ? 'Baran!' : KINDS[c.kind].name) : '';
    el.dataset.trait = c?.trait ?? '';
    el.querySelector('.gr-person').innerHTML = '';
    delete el.dataset.mood;
    el.setAttribute('aria-disabled', String(!c));
  }
  if (!c) {
    el.setAttribute('aria-label', `Tempat ${Number(el.dataset.slot) + 1}: kosong`);
    el.classList.remove('ready');
    return;
  }
  const left = patienceLeft(c);
  const mood = moodOf(left);
  if (el.dataset.mood !== mood) {
    el.dataset.mood = mood;
    el.querySelector('.gr-person').innerHTML = customerSvg(c.kind, c.look, mood, c.trait);
  }
  el.querySelector('.gr-patience i').style.transform = `scaleX(${left.toFixed(3)})`;
  const secs = String(secondsLeft(c));
  const secsEl = el.querySelector('.gr-secs');
  if (secsEl.textContent !== secs) secsEl.textContent = secs;
  el.classList.toggle('ready', !trayEmpty(tray) && matches(c.order, tray));
  const who = c.trait === 'scam' ? `${KINDS[c.kind].name} bercermin mata hitam (scammer)` : c.trait === 'baran' ? `${KINDS[c.kind].name} baran` : KINDS[c.kind].name;
  const label = `Tempat ${Number(el.dataset.slot) + 1}: ${who} mahu ${describe(c.order)}. ${secs} saat lagi.`;
  if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
}

/** The level (1-based) whose menu first has this item. */
const opensAt = (k) => LEVELS.findIndex((l) => l.adds.includes(k)) + 1;

function renderStation(el, k, g) {
  // Not on this level's menu yet: locked, with the level that brings it.
  const locked = !menuAt(g.level).includes(k);
  if (el.dataset.locked !== String(locked)) {
    el.dataset.locked = String(locked);
    el.classList.toggle('locked', locked);
    el.querySelector('.gr-st-lock').textContent = locked ? `Level ${opensAt(k)}` : '';
    el.setAttribute('aria-disabled', String(locked));
    delete el.dataset.state;
  }
  if (locked) {
    el.setAttribute('aria-label', `${ITEMS[k].name}, dibuka di Level ${opensAt(k)}`);
    el.setAttribute('aria-pressed', 'false');
    return;
  }
  const onTray = k === 'nasi' ? g.tray.nasi : g.tray.lauk.includes(k) || g.tray.air === k;
  el.setAttribute('aria-pressed', String(onTray));
  if (!(k in BATCH)) {
    if (!el.dataset.state) {
      el.dataset.state = 'ok';
      el.setAttribute('aria-label', ITEMS[k].name);
    }
    return;
  }
  const b = BATCH[k];
  const cooking = g.batch[k] > 0;
  const state = cooking ? 'cook' : g.stock[k] > 0 ? `ok:${g.stock[k]}` : 'out';
  if (cooking) el.querySelector('.gr-st-cook i').style.transform = `scaleX(${(1 - g.batch[k] / b.seconds).toFixed(3)})`;
  if (el.dataset.state === state) return;
  el.dataset.state = state;
  el.classList.toggle('cooking', cooking);
  el.classList.toggle('out', state === 'out');
  const stock = el.querySelector('.gr-st-stock');
  if (cooking) stock.textContent = k === 'ayam' ? 'Menggoreng…' : 'Menarik…';
  else if (state === 'out') stock.textContent = `Habis · ${b.verb}`;
  else stock.textContent = `×${g.stock[k]}`;
  el.setAttribute('aria-label', `${ITEMS[k].name}, ${cooking ? stock.textContent : state === 'out' ? `habis. Ketik untuk ${b.verb.toLowerCase()}` : `${g.stock[k]} ada`}`);
}

function renderTray(g) {
  const el = $('#tray');
  const key = JSON.stringify(g.tray);
  if (el.dataset.tray === key) return;
  el.dataset.tray = key;
  const empty = trayEmpty(g.tray);
  el.classList.toggle('empty', empty);
  el.innerHTML = empty
    ? '<span class="gr-tray-empty">Dulang kosong</span>'
    : [g.tray.nasi && 'nasi', ...g.tray.lauk, g.tray.air].filter(Boolean).map(itemSvg).join('');
  el.setAttribute('aria-label', empty ? 'Dulang kosong' : `Dulang: ${describe(g.tray)}`);
  $('#btn-bin').disabled = empty;
}

/** Brings the stall up to date with the game; `hint` (round.js teachHint) glows, or null. */
export function renderStall(g, hint) {
  const slots = $('#counter').children;
  for (let i = 0; i < SLOTS; i++) renderSlot(slots[i], g.counter[i], g.tray);
  for (const el of $('#stations').children) renderStation(el, el.dataset.key, g);
  renderTray(g);
  const q = $('#queue');
  const n = g.queue.length;
  const text = n ? `+${n} lagi beratur` : '';
  if (q.textContent !== text) q.textContent = text;
  q.classList.toggle('long', n >= 4);
  for (const el of document.querySelectorAll('#screen-game [data-key]')) el.classList.toggle('hint', el.dataset.key === hint);
}

/** A word or the points floating up from a place at the counter (-1: from the queue). */
export function floatAt(slot, text, kind = 'good') {
  const host = slot >= 0 ? $('#counter').children[slot] : $('#queue');
  const f = h('span', `gr-float gr-float-${kind}`);
  f.textContent = text;
  host.append(f);
  setTimeout(() => f.remove(), 1100);
}

/** Restarts a one-off CSS animation (shake, pop) on an element. */
export function bump(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
