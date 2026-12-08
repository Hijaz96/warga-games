// The comic speech bubble: the teacher's words typed out a few letters at a time while their mouth
// moves. A tap on the bubble shows the whole line at once. The player's own answer can show in a
// bubble of their own, on the other side, with their profile's initial.

const TYPE_MS = 24;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * `bubble` holds `.hc-say` (the words); `onTalk(on)` starts and stops the teacher's mouth.
 * Returns { say(text, { extra }) → Promise (resolves when all of it shows), finish(), busy }.
 */
export function createBubble(bubble, { onTalk = () => {} } = {}) {
  const text = bubble.querySelector('.hc-say');
  const extraBox = bubble.querySelector('.hc-say-extra');
  let timer = 0;
  let pending = null;
  let full = '';

  function finish() {
    clearTimeout(timer);
    timer = 0;
    text.textContent = full;
    bubble.classList.remove('typing');
    onTalk(false);
    const p = pending;
    pending = null;
    p?.();
  }

  bubble.addEventListener('click', () => { if (timer) finish(); });

  return {
    /** Types `line`; `extra` (a node, e.g. an ayah in Arabic) shows under it once typed. */
    say(line, { extra = null } = {}) {
      if (timer) finish();
      full = line;
      extraBox?.replaceChildren();
      bubble.hidden = false;
      bubble.classList.remove('pop');
      void bubble.offsetWidth; // restart the pop
      bubble.classList.add('pop');
      return new Promise((resolve) => {
        pending = () => {
          if (extra && extraBox) extraBox.replaceChildren(extra);
          resolve();
        };
        if (reduced() || !line) return finish();
        text.textContent = '';
        bubble.classList.add('typing');
        onTalk(true);
        let i = 0;
        const step = () => {
          // A few letters a step, and a pause after a full stop or comma, like speech.
          i = Math.min(full.length, i + 2);
          text.textContent = full.slice(0, i);
          if (i >= full.length) return finish();
          const ch = full[i - 1];
          timer = setTimeout(step, /[.!?]/.test(ch) ? TYPE_MS * 8 : ch === ',' ? TYPE_MS * 4 : TYPE_MS);
        };
        timer = setTimeout(step, TYPE_MS);
      });
    },
    finish,
    get busy() { return Boolean(timer); },
  };
}

/** The player's reply bubble: their words (or an Arabic answer) beside their initial. */
export function reply(box, { initial = '?', text = '', ar = false } = {}) {
  if (!text) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.querySelector('.avatar').textContent = initial;
  const p = box.querySelector('.hc-reply-text');
  p.textContent = text;
  p.lang = ar ? 'ar' : 'ms';
  p.dir = ar ? 'rtl' : 'ltr';
  p.classList.toggle('ayah-text', ar);
  box.classList.remove('pop');
  void box.offsetWidth;
  box.classList.add('pop');
}
