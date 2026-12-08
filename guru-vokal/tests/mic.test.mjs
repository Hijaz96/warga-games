// Guru Vokal's microphone, where the game runs: a browser, or AppsWarga's web view (bridge 6
// grants the page the microphone when the hub's Microphone switch is on).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { micMessage, appMicBlocked, micHost, askMs, APP_MIC_VERSION } from '../js/mic.js';

const browser = { app: false };
const app = (version, capabilities = ['microphone']) => ({ app: true, version, capabilities });

test('in a browser: the browser\'s words', () => {
  assert.match(micMessage({ kind: 'denied' }, browser), /tetapan pelayar/);
  assert.match(micMessage({ kind: 'unsupported' }, browser), /Chrome atau Safari/);
  assert.match(micMessage({ kind: 'none' }, browser), /Tiada mikrofon/);
  assert.match(micMessage({ kind: 'error', message: 'x' }, browser), /\(x\)/);
  assert.equal(micMessage({ kind: 'denied' }), micMessage({ kind: 'denied' }, browser), 'a browser by default');
});

test('in AppsWarga older than 6: update AppsWarga', () => {
  assert.equal(APP_MIC_VERSION, 6);
  assert.equal(appMicBlocked(app(5, null)), 'old');
  for (const kind of ['denied', 'timeout', 'unsupported', 'error']) {
    assert.match(micMessage({ kind }, app(5, null)), /Kemas kini AppsWarga/, kind);
  }
  // No microphone at all is no app's fault.
  assert.match(micMessage({ kind: 'none' }, app(5, null)), /Tiada mikrofon/);
});

test('in AppsWarga 6+ with the switch off: not switched on, not "denied"', () => {
  const off = app(6, ['speech']);
  assert.equal(appMicBlocked(off), 'off');
  assert.match(micMessage({ kind: 'denied' }, off), /belum dihidupkan untuk Arked Warga/);
});

test('in AppsWarga 6+ with the switch on: the phone\'s settings for AppsWarga', () => {
  const on = app(6);
  assert.equal(appMicBlocked(on), null);
  assert.match(micMessage({ kind: 'denied' }, on), /AppsWarga dalam Tetapan telefon/);
  assert.match(micMessage({ kind: 'timeout' }, on), /AppsWarga dalam Tetapan telefon/);
  // Switches unknown (getAppInfo without them): not taken as off.
  assert.equal(appMicBlocked(app(6, null)), null);
  assert.equal(appMicBlocked(browser), null);
});

test('the wait for an answer: longer for AppsWarga\'s own prompt', () => {
  assert.equal(askMs(false), 8000);
  assert.equal(askMs(true), 20000);
});

test('micHost reads the version and the switches from the bridge', async () => {
  const saved = globalThis.window;
  try {
    globalThis.window = {};
    assert.deepEqual(await micHost(), { app: false });
    globalThis.window = { appswarga: { ready: true, version: 6, callHandler: async (name) => (name === 'getAppInfo' ? { status: 'success', data: { capabilities: ['microphone'] } } : null) } };
    assert.deepEqual(await micHost(), { app: true, version: 6, capabilities: ['microphone'] });
    globalThis.window = { appswarga: { ready: true, version: 5, callHandler: async () => ({ status: 'success', data: {} }) } };
    assert.deepEqual(await micHost(), { app: true, version: 5, capabilities: null });
    globalThis.window = { appswarga: { ready: true, version: 6, callHandler: async () => { throw new Error('gone'); } } };
    assert.deepEqual(await micHost(), { app: true, version: 6, capabilities: null });
  } finally {
    globalThis.window = saved;
  }
});
