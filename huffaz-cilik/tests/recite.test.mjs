// The reciter's sessions, with a stand-in for the browser's speech recognition: a recognizer that
// is replaced can't start listening again, stop() waits for the last words, dispose() ends it all.
import { test } from 'node:test';
import assert from 'node:assert/strict';

/** A recognizer that does nothing until the test makes it speak (say) or end (end). */
class FakeRecognition {
  static made = [];
  constructor() {
    this.started = false;
    this.stopped = false;
    this.results = [];
    FakeRecognition.made.push(this);
  }
  start() { this.started = true; }
  stop() { this.stopped = true; }
  abort() { this.stopped = true; }
  /** As a browser does: a result still being heard is replaced in place, then made final. */
  say(text, isFinal) {
    const r = [{ transcript: text }];
    r.isFinal = isFinal;
    if (this.results.length && !this.results.at(-1).isFinal) this.results[this.results.length - 1] = r;
    else this.results.push(r);
    this.onresult?.({ results: this.results });
  }
  end() { this.onend?.(); }
}

// A window that can carry events (AppsWarga's dictation events arrive on it).
globalThis.window = Object.assign(new EventTarget(), { SpeechRecognition: FakeRecognition });
const { createReciter, speechEngine, BRIDGE_OPTIONS, QUICK_END_MS } = await import('../js/recite.js');
const tick = () => new Promise((r) => setTimeout(r, 0));

function setup() {
  FakeRecognition.made = [];
  const heard = [];
  const states = [];
  const reciter = createReciter({ onHeard: (f, i) => heard.push([f, i]), onState: (s) => states.push(s) });
  return { reciter, heard, states };
}

test('a recognizer stopped and replaced at once ends without starting another', () => {
  const { reciter } = setup();
  reciter.start();
  reciter.stop();
  reciter.start(); // the mic pressed again before the first one has ended
  assert.equal(FakeRecognition.made.length, 2);
  FakeRecognition.made[0].end(); // its late end: wanted is true again, but it is not the newest
  assert.equal(FakeRecognition.made.length, 2, 'no third recognizer');
  FakeRecognition.made[1].end(); // the newest ending by itself (a silence) does start again
  assert.equal(FakeRecognition.made.length, 3);
});

test('each recognizer counts its own settled results', () => {
  const { reciter, heard } = setup();
  reciter.start();
  const a = FakeRecognition.made[0];
  a.say('قل', true);
  reciter.stop();
  reciter.start();
  const b = FakeRecognition.made[1];
  b.say('هو', true);
  a.say('الله', true); // the replaced one hands over its last settled words, once
  assert.deepEqual(heard.map(([f]) => f), ['قل', 'هو', 'الله']);
});

test('stop() resolves after the end, with the final words passed on first', async () => {
  const { reciter, heard } = setup();
  reciter.start();
  const a = FakeRecognition.made[0];
  a.say('قل هو', false); // still being heard
  let done = false;
  const stopping = reciter.stop().then(() => { done = true; });
  await tick();
  assert.equal(done, false, 'waits for the end');
  a.say('قل هو', true); // stopping turns it final
  a.end();
  await stopping;
  assert.equal(done, true);
  assert.deepEqual(heard.at(-1), ['قل هو', '']);
});

test('stop() gives up waiting after a while if the end never comes', async () => {
  const { reciter } = setup();
  reciter.start();
  const t = Date.now();
  await reciter.stop(30);
  assert.ok(Date.now() - t >= 25);
});

test('dispose() ends it all: no more words, no restart', async () => {
  const { reciter, heard } = setup();
  reciter.start();
  const a = FakeRecognition.made[0];
  reciter.dispose();
  a.say('قل', true);
  a.end();
  reciter.start();
  assert.equal(heard.length, 0);
  assert.equal(FakeRecognition.made.length, 1);
  assert.equal(a.stopped, true);
  await reciter.stop(); // nothing left to wait for
});

test("Chromium without Google's speech service: 'network' while online is 'service'", () => {
  FakeRecognition.made = [];
  const errors = [];
  const reciter = createReciter({ onHeard() {}, onError: (c) => errors.push(c), online: () => true });
  reciter.start();
  FakeRecognition.made[0].onerror({ error: 'network' });
  assert.deepEqual(errors, ['service']);
  assert.equal(reciter.running, false);
});

test("'network' while offline stays 'network'", () => {
  FakeRecognition.made = [];
  const errors = [];
  const reciter = createReciter({ onHeard() {}, onError: (c) => errors.push(c), online: () => false });
  reciter.start();
  FakeRecognition.made[0].onerror({ error: 'network' });
  assert.deepEqual(errors, ['network']);
});

test('a recognizer that ends at once, again and again, hearing nothing: no service (no endless restarts)', () => {
  FakeRecognition.made = [];
  const errors = [];
  let t = 0;
  const reciter = createReciter({ onHeard() {}, onError: (c) => errors.push(c), now: () => t });
  reciter.start();
  for (let n = 0; n < 5 && reciter.running; n++) {
    t += 50; // ends 50 ms after it started
    FakeRecognition.made.at(-1).end();
  }
  assert.deepEqual(errors, ['service']);
  assert.equal(FakeRecognition.made.length, 3, 'stopped after three quick ends');
  assert.equal(reciter.running, false);
});

test('ending after a silence, or after hearing words, keeps restarting as before', () => {
  FakeRecognition.made = [];
  const errors = [];
  let t = 0;
  const reciter = createReciter({ onHeard() {}, onError: (c) => errors.push(c), now: () => t });
  reciter.start();
  for (let n = 0; n < 5; n++) {
    t += 5000; // a few seconds of silence, then it ends by itself
    FakeRecognition.made.at(-1).end();
  }
  FakeRecognition.made.at(-1).say('قل', true);
  t += 10;
  FakeRecognition.made.at(-1).end(); // quick, but it heard a word
  assert.deepEqual(errors, []);
  assert.equal(FakeRecognition.made.length, 7);
  assert.equal(reciter.running, true);
});

test("'service-not-allowed' (an app's web view) is no service, not a blocked microphone", () => {
  FakeRecognition.made = [];
  const errors = [];
  const reciter = createReciter({ onHeard() {}, onError: (c) => errors.push(c) });
  reciter.start();
  FakeRecognition.made[0].onerror({ error: 'service-not-allowed' });
  reciter.start();
  FakeRecognition.made[1].onerror({ error: 'not-allowed' });
  assert.deepEqual(errors, ['service', 'denied']);
});

// ---------- inside AppsWarga: the phone's recognition through the bridge (dictation.*) ----------

/**
 * A stand-in for AppsWarga's bridge: records each call, answers success (or the replies queued for
 * a handler), and lets the test send the dictation events. Removed again by the returned done().
 */
function fakeBridge(version = 6) {
  const calls = [];
  const replies = {};
  window.appswarga = {
    ready: true,
    version,
    callHandler(name, options) {
      calls.push([name, options]);
      return Promise.resolve(replies[name]?.shift() ?? { status: 'success', data: {} });
    },
  };
  const send = (type, detail) => window.dispatchEvent(Object.assign(new Event(type), { detail }));
  return {
    calls,
    replies,
    names: () => calls.map(([n]) => n),
    words: (words, done = false) => send('appswargaDictation', { words, done }),
    end: (problem = null) => send('appswargaDictationEnd', { problem }),
    done: () => { delete window.appswarga; },
  };
}

function bridgeSetup(opts = {}) {
  FakeRecognition.made = [];
  const heard = [];
  const states = [];
  const errors = [];
  const reciter = createReciter({
    onHeard: (f, i) => heard.push([f, i]), onState: (s) => states.push(s), onError: (c) => errors.push(c), ...opts,
  });
  return { reciter, heard, states, errors };
}

test('AppsWarga 6 listens through the bridge; an older AppsWarga, or none, uses the browser', async () => {
  const old = fakeBridge(5);
  assert.equal(speechEngine(), 'browser');
  const a = bridgeSetup();
  a.reciter.start();
  assert.equal(FakeRecognition.made.length, 1);
  assert.deepEqual(old.calls, []);
  a.reciter.dispose();
  old.done();

  const app = fakeBridge(6);
  assert.equal(speechEngine(), 'bridge');
  const b = bridgeSetup();
  b.reciter.start();
  await tick();
  assert.equal(FakeRecognition.made.length, 0);
  assert.deepEqual(app.calls, [['dictation.start', BRIDGE_OPTIONS]]);
  assert.deepEqual(BRIDGE_OPTIONS, { language: 'ar', pauseFor: 6, listenFor: 60 });
  b.reciter.dispose();
  app.done();
  assert.equal(speechEngine(), 'browser');
});

test('bridge: the words come as still being heard, settle with done, and a pause starts a new session', async () => {
  const app = fakeBridge();
  const { reciter, heard, states } = bridgeSetup();
  reciter.start();
  await tick();
  app.words('قل');
  app.words('قل هو');
  app.words('قل هو الله', true);
  app.words('أحد'); // after done: not this session's
  assert.deepEqual(heard, [['', 'قل'], ['', 'قل هو'], ['قل هو الله', '']]);
  app.end(null); // a pause: still reciting, so it listens again
  await tick();
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.start']);
  app.words('أحد', true);
  assert.deepEqual(heard.at(-1), ['أحد', '']);
  assert.equal(reciter.running, true);
  assert.equal(states[0], 'listening');
  reciter.dispose();
  app.done();
});

test('bridge: stop() asks the app to stop and waits for its end, the last words passed on first', async () => {
  const app = fakeBridge();
  const { reciter, heard, states } = bridgeSetup();
  reciter.start();
  await tick();
  app.words('قل هو');
  let done = false;
  const stopping = reciter.stop().then(() => { done = true; });
  await tick();
  assert.equal(done, false, 'waits for the end');
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.stop']);
  app.words('قل هو الله', true);
  app.end(null);
  await stopping;
  assert.deepEqual(heard.at(-1), ['قل هو الله', '']);
  assert.equal(states.at(-1), 'stopped');
  assert.equal(app.names().filter((n) => n === 'dictation.start').length, 1, 'no new session after a stop');
  reciter.dispose();
  app.done();
});

test('bridge: a session that ends without done still settles its words', async () => {
  const app = fakeBridge();
  const { reciter, heard } = bridgeSetup();
  reciter.start();
  await tick();
  app.words('قل هو');
  const stopping = reciter.stop();
  app.end(null);
  await stopping;
  assert.deepEqual(heard, [['', 'قل هو'], ['قل هو', '']]);
  reciter.dispose();
  app.done();
});

test('bridge: started again while the last session is still ending, the next starts on its end', async () => {
  const app = fakeBridge();
  const { reciter } = bridgeSetup();
  reciter.start();
  await tick();
  reciter.stop();
  reciter.start(); // the mic pressed again at once
  await tick();
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.stop'], 'no start while one is open');
  app.end(null);
  await tick();
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.stop', 'dictation.start']);
  reciter.dispose();
  app.done();
});

test('bridge: dispose() cancels the session, and nothing it sends later gets through', async () => {
  const app = fakeBridge();
  const { reciter, heard } = bridgeSetup();
  reciter.start();
  await tick();
  reciter.dispose();
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.cancel']);
  app.words('قل', true);
  app.end(null);
  reciter.start();
  await tick();
  assert.deepEqual(heard, []);
  assert.equal(app.names().length, 2);
  await reciter.stop();
  app.done();
});

test('bridge: how a session ends: denied, no Arabic, failed, put in the background', async () => {
  for (const [problem, want] of [['denied', ['denied']], ['unavailable', ['language-not-supported']], ['failed', ['service']], ['interrupted', []]]) {
    const app = fakeBridge();
    const { reciter, errors, states } = bridgeSetup();
    reciter.start();
    await tick();
    app.end(problem);
    await tick();
    assert.deepEqual(errors, want, problem);
    assert.equal(reciter.running, false, problem);
    assert.equal(states.at(-1), 'stopped', problem);
    assert.equal(app.names().length, 1, `${problem}: not started again`);
    reciter.dispose();
    app.done();
  }
});

test('bridge: why a start is refused, and BUSY cancels and tries once more', async () => {
  const cases = [
    ['PERMISSION_DENIED', 'denied'], ['NOT_AVAILABLE', 'service'], ['UNKNOWN_HANDLER', 'service'],
    ['CAPABILITY_NOT_ENABLED', 'not-enabled'], ['INTERNAL_ERROR', 'start'],
  ];
  for (const [code, want] of cases) {
    const app = fakeBridge();
    app.replies['dictation.start'] = [{ status: 'error', code }];
    const { reciter, errors } = bridgeSetup();
    reciter.start();
    await tick();
    assert.deepEqual(errors, [want], code);
    assert.equal(reciter.running, false, code);
    reciter.dispose();
    app.done();
  }
  const app = fakeBridge();
  app.replies['dictation.start'] = [{ status: 'error', code: 'BUSY' }];
  const { reciter, errors } = bridgeSetup();
  reciter.start();
  await tick();
  await tick();
  assert.deepEqual(app.names(), ['dictation.start', 'dictation.cancel', 'dictation.start']);
  assert.deepEqual(errors, []);
  assert.equal(reciter.running, true);
  reciter.dispose();
  app.done();

  const busy = fakeBridge();
  busy.replies['dictation.start'] = [{ status: 'error', code: 'BUSY' }, { status: 'error', code: 'BUSY' }];
  const twice = bridgeSetup();
  twice.reciter.start();
  for (let i = 0; i < 4; i++) await tick();
  assert.deepEqual(twice.errors, ['service'], 'busy again: give up');
  twice.reciter.dispose();
  busy.done();
});

test('bridge: sessions that end at once, again and again, hearing nothing: no speech (no endless restarts)', async () => {
  const app = fakeBridge();
  let t = 0;
  const { reciter, errors } = bridgeSetup({ now: () => t });
  reciter.start();
  for (let n = 0; n < 5 && reciter.running; n++) {
    await tick();
    t += QUICK_END_MS / 10;
    app.end('noMatch');
  }
  assert.deepEqual(errors, ['service']);
  assert.equal(app.names().length, 3, 'stopped after three quick ends');
  // Ending after a real pause keeps going.
  const slow = fakeBridge();
  const s = bridgeSetup({ now: () => t });
  s.reciter.start();
  for (let n = 0; n < 4; n++) {
    await tick();
    t += 7000;
    slow.end('noMatch');
  }
  await tick();
  assert.deepEqual(s.errors, []);
  assert.equal(s.reciter.running, true);
  s.reciter.dispose();
  reciter.dispose();
  slow.done();
  app.done();
});
