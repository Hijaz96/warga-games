import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { initKeyboard, REPEAT_AFTER_MS, REPEAT_EVERY_MS } from '../shared/keyboard.js';

// A keyboard of fake buttons laid out 50px apart; keyAt finds the button under a point.
function setup(labels = ['A', 'B', 'C']) {
  const handlers = {};
  const classes = () => {
    const set = new Set();
    return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
  };
  const pop = { hidden: true, style: { setProperty() {} }, setAttribute() {}, textContent: '' };
  const doc = { body: { append() {} }, createElement: () => pop, addEventListener() {}, defaultView: { innerWidth: 400, addEventListener() {} } };
  const kb = {
    ownerDocument: doc, dataset: {}, classList: classes(),
    contains: (b) => keys.includes(b),
    addEventListener(type, handler) { handlers[type] = handler; },
  };
  const keys = labels.map((label, i) => {
    const key = {
      label, disabled: false, textContent: label, dataset: label.length === 1 ? {} : { pop: '' },
      repeat: label === 'DEL', classList: classes(),
      hasAttribute: (a) => a === 'data-repeat' && key.repeat,
      closest: () => key,
      getBoundingClientRect: () => ({ left: i * 50, right: i * 50 + 40, top: 0, bottom: 50, width: 40, height: 50 }),
    };
    return key;
  });
  const keyAt = (x) => keys[Math.floor(x / 50)] ?? null;
  const typed = [];
  let buzzes = 0;
  initKeyboard(kb, (k) => typed.push(k.label), { keyAt, haptic: () => buzzes++ });
  const send = (type, x, id = 1, patch = {}) => {
    const event = { type, target: keyAt(x), pointerId: id, button: 0, clientX: x, clientY: 25, detail: 1, preventDefault() {}, ...patch };
    handlers[type](event);
  };
  return { kb, keys, pop, send, typed, buzzes: () => buzzes };
}

test('a touch shows the letter at once, buzzes, and types it on release', () => {
  const k = setup();
  k.send('pointerdown', 10);
  assert.equal(k.pop.hidden, false);
  assert.equal(k.pop.textContent, 'A');
  assert.equal(k.keys[0].classList.contains('is-down'), true);
  assert.equal(k.buzzes(), 1);
  assert.deepEqual(k.typed, []);
  k.send('pointerup', 10);
  assert.deepEqual(k.typed, ['A']);
  assert.equal(k.pop.hidden, true);
  assert.equal(k.keys[0].classList.contains('is-down'), false);
  assert.equal(k.kb.classList.contains('kb-native'), true);
  assert.equal('ownTouch' in k.kb.dataset, true);
});

test('sliding to another key types that key; sliding off, or a cancelled touch, types nothing', () => {
  const slide = setup();
  slide.send('pointerdown', 10);
  slide.send('pointermove', 60);
  assert.equal(slide.pop.textContent, 'B');
  assert.equal(slide.keys[0].classList.contains('is-down'), false);
  slide.send('pointerup', 60);
  assert.deepEqual(slide.typed, ['B']);

  const off = setup();
  off.send('pointerdown', 10);
  off.send('pointermove', 500);
  assert.equal(off.pop.hidden, true);
  off.send('pointerup', 500);
  assert.deepEqual(off.typed, []);

  const cancelled = setup();
  cancelled.send('pointerdown', 10);
  cancelled.send('pointercancel', 10);
  cancelled.send('pointerup', 10);
  assert.deepEqual(cancelled.typed, []);
});

test('a disabled key cannot be pressed, and one disabled while held is not typed', () => {
  const k = setup();
  k.keys[0].disabled = true;
  k.send('pointerdown', 10);
  k.send('pointerup', 10);
  assert.deepEqual(k.typed, []);
  assert.equal(k.buzzes(), 0);
  k.send('pointerdown', 60);
  k.keys[1].disabled = true;
  k.send('pointerup', 60);
  assert.deepEqual(k.typed, []);
});

test('a second finger types the first key straight away, keeping the order', () => {
  const k = setup();
  k.send('pointerdown', 10, 1);
  k.send('pointerdown', 60, 2);
  assert.deepEqual(k.typed, ['A']);
  k.send('pointerup', 10, 1); // already typed
  k.send('pointerup', 60, 2);
  assert.deepEqual(k.typed, ['A', 'B']);
});

test('a data-repeat key keeps going while held, and its release adds nothing more', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const k = setup(['A', 'DEL']);
    k.send('pointerdown', 60);
    assert.equal(k.pop.hidden, true); // not one letter: no bubble
    mock.timers.tick(REPEAT_AFTER_MS - 1);
    assert.deepEqual(k.typed, []);
    mock.timers.tick(1);
    mock.timers.tick(REPEAT_EVERY_MS);
    mock.timers.tick(REPEAT_EVERY_MS);
    assert.deepEqual(k.typed, ['DEL', 'DEL', 'DEL']);
    k.send('pointerup', 60);
    mock.timers.tick(1000);
    assert.deepEqual(k.typed, ['DEL', 'DEL', 'DEL']);

    const tap = setup(['A', 'DEL']);
    tap.send('pointerdown', 60);
    tap.send('pointerup', 60);
    mock.timers.tick(1000);
    assert.deepEqual(tap.typed, ['DEL']);
  } finally {
    mock.timers.reset();
  }
});

test('only a click with no pointer behind it (Enter or Space on a focused key) types', () => {
  const k = setup();
  k.send('click', 10, 1, { detail: 1 });
  assert.deepEqual(k.typed, []);
  k.send('click', 10, 1, { detail: 0 });
  assert.deepEqual(k.typed, ['A']);
  k.send('pointerdown', 10, 1, { button: 2 }); // a right-click
  k.send('pointerup', 10);
  assert.deepEqual(k.typed, ['A']);
});

test('an AppsWarga theme tints the keyboard: its greys lean toward the theme, the keys stay white', async () => {
  const { paletteFor } = await import('../shared/appswarga.js');
  const names = ['--kb-bg', '--kb-key-ink', '--kb-key-down', '--kb-key-off', '--kb-key-off-ink'];
  const blue = paletteFor({ primaryColor: '#1e88e5' });
  const red = paletteFor({ primaryColor: '#d32f2f' });
  for (const name of names) assert.match(blue[name], /^#[0-9a-f]{6}$/, name);
  assert.equal('--kb-key' in blue, false);
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  assert.ok(channel(blue['--kb-bg'], 2) > channel(blue['--kb-bg'], 0), 'a blue theme gives a bluish keyboard');
  assert.ok(channel(red['--kb-bg'], 0) > channel(red['--kb-bg'], 2), 'a red theme gives a reddish keyboard');
});
