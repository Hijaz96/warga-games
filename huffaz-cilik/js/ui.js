// Small helpers the screens share (main.js, oral.js): making elements, Arabic text, the toast,
// numbers and times, and the teacher's lines with the player's name in them.
import { surahOf } from './bank.js';
import { GURU, say } from './lines.js';
import { settings } from './store.js';
import { loadProfile } from '../../shared/profile.js';

export const $ = (sel) => document.querySelector(sel);

export function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

export function button(className, text, onClick) {
  const b = h('button', className, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/** Arabic text in the Quran's font, right to left. */
export function arabic(tag, text, className = '') {
  const e = h(tag, `ayah-text ${className}`.trim(), text);
  e.lang = 'ar';
  e.dir = 'rtl';
  return e;
}

export function svgInto(el, svg) {
  el.innerHTML = svg;
  return el;
}

let toastTimer = 0;

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  // Long enough to read: 2.4 s, more for a long message (about 15 letters a second).
  toastTimer = setTimeout(() => t.classList.remove('show'), Math.max(2400, msg.length * 65));
}

export const fmt = (n) => Number(n).toLocaleString('ms-MY');
export const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vars = () => ({ saya: GURU[settings().guru]?.saya ?? 'Ustaz', nama: loadProfile()?.nickname ?? 'adik' });
/** One of the teacher's lines, with {saya} and {nama} (and `extra`) filled in. */
export const line = (list, extra = {}) => say(list, { ...vars(), ...extra });
export const ayahOf = (no, a) => surahOf(no).ayat[a - 1];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
