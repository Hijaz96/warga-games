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

globalThis.window = { SpeechRecognition: FakeRecognition };
const { createReciter } = await import('../js/recite.js');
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
