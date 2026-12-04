/**
 * An on-screen keyboard that behaves like the phone's own:
 * - touching a letter key shows it large in a bubble above the finger, with a light buzz;
 * - the key types when the finger lifts, and a finger that slides to another key types that
 *   key instead (sliding off the keyboard types nothing);
 * - a key marked `data-repeat` (Padam) keeps going while held;
 * - a second finger landing types the first finger's key at once, so fast two-thumb typing
 *   keeps its order.
 *
 * `kb` holds the key buttons (rows of them, any markup). `onKey(button)` gets each key typed;
 * read your own data-* off the button. A disabled key, or one with `pointer-events: none`,
 * cannot be pressed. A key focused and activated from a hardware keyboard (Enter or Space)
 * still types. The bubble shows a key's `data-pop`, or its text when that is one character.
 *
 * The keyboard handles its own touches, so it is marked `data-own-touch` for touch-buttons.js.
 * Its look is in base.css (`.kb-native`, `.key-pop`); the game styles `.key` and `.key.is-down`.
 * Returns `cancel()`, which lets go of any key held down without typing it.
 */
import { appsWargaHaptic } from './appswarga.js';

export const REPEAT_AFTER_MS = 420;
export const REPEAT_EVERY_MS = 70;

export function initKeyboard(kb, onKey, {
  haptic = () => appsWargaHaptic('selection'),
  keyAt = (x, y) => kb.ownerDocument.elementFromPoint(x, y)?.closest?.('button') ?? null,
} = {}) {
  const doc = kb.ownerDocument;
  const view = doc.defaultView;
  const usable = (b) => (b && kb.contains(b) && !b.disabled ? b : null);
  const presses = new Map(); // pointerId -> { key, timer, repeated }
  kb.classList.add('kb-native');
  kb.dataset.ownTouch = '';

  const pop = doc.createElement('div');
  pop.className = 'key-pop';
  pop.setAttribute('aria-hidden', 'true');
  pop.hidden = true;
  doc.body.append(pop);
  let popOwner = null;

  function showPop(id, key) {
    const text = key.dataset.pop ?? key.textContent.trim();
    if (text.length !== 1) {
      if (popOwner === id) hidePop();
      return;
    }
    const r = key.getBoundingClientRect();
    const w = r.width + 14;
    const h = r.height * 2.2;
    const half = w / 2;
    const vw = view?.innerWidth ?? r.right + half;
    const cx = Math.min(Math.max(r.left + r.width / 2, half + 2), vw - half - 2);
    pop.textContent = text;
    pop.style.left = `${cx - half}px`;
    pop.style.top = `${r.bottom - h}px`;
    pop.style.width = `${w}px`;
    pop.style.height = `${h}px`;
    pop.style.setProperty('--kh', `${r.height}px`);
    pop.hidden = false;
    popOwner = id;
  }

  function hidePop() {
    pop.hidden = true;
    popOwner = null;
  }

  function hold(id, p, key) {
    p.key = key;
    if (!key) {
      if (popOwner === id) hidePop();
      return;
    }
    key.classList.add('is-down');
    showPop(id, key);
    if (key.hasAttribute('data-repeat')) {
      p.timer = setTimeout(function again() {
        if (!usable(p.key)) return;
        p.repeated = true;
        onKey(p.key);
        p.timer = setTimeout(again, REPEAT_EVERY_MS);
      }, REPEAT_AFTER_MS);
    }
  }

  function letGo(id, p) {
    clearTimeout(p.timer);
    p.timer = 0;
    p.key?.classList.remove('is-down');
    if (popOwner === id) hidePop();
  }

  function finish(id, commit) {
    const p = presses.get(id);
    if (!p) return;
    presses.delete(id);
    letGo(id, p);
    if (commit && usable(p.key) && !p.repeated) onKey(p.key);
  }

  kb.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const key = usable(e.target?.closest?.('button'));
    if (!key) return;
    e.preventDefault(); // no focus moved to the key, no text selection, no long-press menu
    for (const id of [...presses.keys()]) finish(id, true); // a second finger: type the first key now
    try { kb.setPointerCapture?.(e.pointerId); } catch { /* the pointer is already gone */ }
    const p = { key: null, timer: 0, repeated: false };
    presses.set(e.pointerId, p);
    hold(e.pointerId, p, key);
    haptic();
  });

  kb.addEventListener('pointermove', (e) => {
    const p = presses.get(e.pointerId);
    if (!p) return;
    const key = usable(keyAt(e.clientX, e.clientY));
    if (key === p.key) return;
    letGo(e.pointerId, p);
    p.repeated = false;
    hold(e.pointerId, p, key);
  });

  kb.addEventListener('pointerup', (e) => finish(e.pointerId, true));
  kb.addEventListener('pointercancel', (e) => finish(e.pointerId, false));

  // Pointer presses were handled above; a click with no pointer behind it (detail 0) is a
  // focused key activated from a hardware keyboard.
  kb.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    const key = usable(e.target?.closest?.('button'));
    if (key) onKey(key);
  });

  const cancel = () => {
    for (const id of [...presses.keys()]) finish(id, false);
  };
  view?.addEventListener('blur', cancel);
  doc.addEventListener('visibilitychange', cancel);
  return cancel;
}
