/**
 * Buttons that answer a touch at once. iOS (WebKit, so every browser on an iPhone, and the
 * AppsWarga web view) can hold a tap's click back a few hundred ms or drop it, so a button
 * feels late; and it sends no click at all while two fingers overlap. This clicks a touched
 * button as the finger lifts, then swallows the browser's own click that follows. Each finger
 * is followed on its own, so two thumbs tapping fast both count. Click handlers and keyboard use
 * are unchanged; a finger that moves (a scroll or a drag) or lifts outside the button is not a
 * tap.
 *
 * A button marked `data-press` (on it or a parent) clicks as the finger lands instead: for a
 * game's own play buttons, on a screen that doesn't scroll, where waiting for the lift costs
 * time. Not for buttons that share or start sound (iOS allows those only on a lift).
 *
 * A touch that lands while the list a button is in is still moving (a flick gliding on, or only
 * just stopped) is not a tap either: it is the finger stopping the list, as the browser's own
 * taps treat it. Without this, catching a gliding list of options answers whichever is under the
 * finger. A button outside the moving list (a footer's Seterusnya) still answers at once.
 *
 * Call once at start-up. A button that acts on pointerdown itself (a D-pad, a hold-to-move pad,
 * a piece to drag) carries `data-own-touch`, on it or on a parent, and is left alone.
 */
export const SCROLL_SETTLE_MS = 150;

export function initTouchButtons(root = document, now = () => performance.now()) {
  const presses = new Map(); // pointerId → { button, x, y, fired }
  let activated = []; // recent taps whose own click is still to come: { button, at, x, y }
  let lastScroll = null; // { target, at }: the last thing that scrolled (a gliding list scrolls each frame)
  const moving = (button) => Boolean(lastScroll) && now() - lastScroll.at < SCROLL_SETTLE_MS
    && Boolean(lastScroll.target?.contains?.(button));
  const buttonAt = (target) => target?.closest?.('button');
  const remember = (button, x, y) => {
    const at = now();
    activated = activated.filter((a) => at - a.at <= 800);
    activated.push({ button, at, x, y });
  };
  root.addEventListener('pointerdown', (event) => {
    if (!['touch', 'pen'].includes(event.pointerType)) {
      presses.clear();
      if (event.pointerType === 'mouse') activated = [];
      return;
    }
    const button = buttonAt(event.target);
    if (!button || button.disabled || button.closest('[data-own-touch]')) {
      presses.delete(event.pointerId);
      return;
    }
    if (moving(button)) {
      // Stopping the list: no tap, and the browser's own click (if it sends one) is swallowed too.
      presses.delete(event.pointerId);
      remember(button, event.clientX, event.clientY);
      return;
    }
    const press = { button, x: event.clientX, y: event.clientY, fired: false };
    presses.set(event.pointerId, press);
    if (button.closest('[data-press]')) {
      press.fired = true;
      button.click();
    }
  }, true);
  root.addEventListener('pointermove', (event) => {
    const press = presses.get(event.pointerId);
    if (press && !press.fired && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) presses.delete(event.pointerId);
  }, true);
  root.addEventListener('pointercancel', (event) => { presses.delete(event.pointerId); }, true);
  root.addEventListener('scroll', (event) => {
    lastScroll = { target: event.target, at: now() };
    for (const [id, press] of presses) if (!press.fired) presses.delete(id);
  }, true);
  root.addEventListener('pointerup', (event) => {
    const tap = presses.get(event.pointerId);
    presses.delete(event.pointerId);
    if (!tap) return;
    if (tap.fired) {
      // Clicked as it landed: only the browser's own click, if one comes now, is left to swallow.
      remember(tap.button, event.clientX, event.clientY);
      return;
    }
    if (tap.button.disabled || !tap.button.isConnected) return;
    const bounds = tap.button.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return;
    remember(tap.button, event.clientX, event.clientY);
    event.preventDefault();
    // This runs synchronously in the trusted release gesture, preserving share/audio activation.
    tap.button.click();
  }, { capture: true, passive: false });
  root.addEventListener('click', (event) => {
    if (!activated.length || !event.isTrusted || (event.detail === 0 && event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
    const at = now();
    const button = buttonAt(event.target);
    const i = activated.findIndex((a) => at - a.at <= 800
      && (a.button === button || Math.hypot(event.clientX - a.x, event.clientY - a.y) <= 24));
    if (i < 0) return;
    activated.splice(i, 1);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
