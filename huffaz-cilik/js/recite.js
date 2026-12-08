// Listening to a recitation in Arabic. It hears words, not tajwid, so the oral test checks what was
// recited and in what order. Two engines, chosen once per reciter:
//   * Inside AppsWarga (bridge version 6 or later): the phone's own speech recognition, through
//     the bridge's dictation.start (AppsWarga repo, docs/webapp-bridge.md). Android's web view has
//     no Web Speech API and iOS's refuses it, so this is the only way to listen there.
//   * Elsewhere: the browser's speech recognition (Web Speech API).
// Where there is neither (many in-app browsers) or the microphone is refused, the game offers
// Semak Sendiri.
//
// createReciter() hides which engine is used, so the screen doesn't change with it.
//
// Chromium's recognition sends the voice to Google's speech service, which only Google Chrome may
// use (Edge has its own). Other Chromium browsers (Vivaldi, Brave, Opera, plain Chromium) have
// the API but no service behind it: it fails with 'network' while online, or ends at once without
// a word. Both come out as onError('service'), so the game can tell the player and Semak Sendiri.

const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);

/** A recognizer that ends within this long of starting, having heard nothing, ended at once. */
export const QUICK_END_MS = 1000;
/** This many such ends in a row: the browser has no speech service ('service'). */
export const QUICK_ENDS = 3;

/** The AppsWarga bridge version with dictation, and how the game listens through it. */
export const BRIDGE_VERSION = 6;
/** A pause between ayat is often longer than the default 3 s, so a session waits 6 s of silence. */
export const BRIDGE_OPTIONS = { language: 'ar', pauseFor: 6, listenFor: 60 };

const bridge = () => (typeof window !== 'undefined' ? window.appswarga : null);

/** Whether AppsWarga can listen for the page (its bridge is ready, and new enough). */
export const bridgeSpeech = () => Boolean(bridge()?.ready) && Number(bridge().version) >= BRIDGE_VERSION;

/** Which engine would listen: 'bridge' (AppsWarga), 'browser' (Web Speech API) or null (none). */
export const speechEngine = () => (bridgeSpeech() ? 'bridge' : Recognition() ? 'browser' : null);

/** Whether this page can listen at all. */
export const speechSupported = () => speechEngine() !== null;

/**
 * Starts listening when start() is called (from a tap). onHeard(finalText, interimText) gets the
 * words newly settled since the last call and the words still being heard; onState('listening' |
 * 'stopped'); onError('denied' | 'network' (offline) | 'service' (no speech service in this
 * browser) | 'language-not-supported' | 'audio-capture' | 'unsupported' | 'not-enabled' (AppsWarga's
 * speech switch is off) | 'start' | other). Recognition
 * stops by itself after a silence; while running it is started again at once.
 *
 * Each recognizer keeps its own count of settled results, and only the newest may start listening
 * again: one stopped and started at once ends a moment later, and must not start a second session.
 * stop() resolves once the recognizer has ended, so the final words it hands over on stopping are
 * passed on first (or after `wait` ms, if it never says). dispose() ends it all, with no more calls.
 */
export function createReciter(opts) {
  return bridgeSpeech() ? createBridgeReciter(opts) : createBrowserReciter(opts);
}

function createBrowserReciter({ onHeard, onState = () => {}, onError = () => {}, lang = 'ar-SA', now = () => Date.now(), online = () => typeof navigator === 'undefined' || navigator.onLine !== false }) {
  const R = Recognition();
  let quickEnds = 0; // recognizers in a row that ended at once, hearing nothing
  let rec = null; // the newest recognizer
  let wanted = false;
  let disposed = false;
  const live = new Set(); // recognizers not yet ended (a stopped one may still hand over words)
  let ended = []; // stop()'s waiters

  function settle() {
    if (live.size) return;
    const list = ended;
    ended = [];
    for (const done of list) done();
  }

  function begin() {
    const me = new R();
    let settled = 0; // this recognizer's results already passed on as final
    const startedAt = now();
    let heardAny = false;
    me.lang = lang;
    me.continuous = true;
    me.interimResults = true;
    me.maxAlternatives = 1;
    me.onresult = (e) => {
      if (disposed) return;
      heardAny = true;
      quickEnds = 0;
      let fresh = '';
      let interim = '';
      for (let i = settled; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal && i === settled) {
          fresh += ` ${r[0].transcript}`;
          settled = i + 1;
        } else interim += ` ${r[0].transcript}`;
      }
      // A recognizer already replaced hands over its last settled words, but not its guesses.
      onHeard(fresh.trim(), me === rec ? interim.trim() : '');
    };
    me.onerror = (e) => {
      if (disposed || me !== rec) return;
      // 'not-allowed': the microphone refused. 'service-not-allowed': the browser won't let this
      // page use its speech service (an app's web view, such as iOS's WKWebView): no service.
      let code = e.error === 'not-allowed' ? 'denied' : e.error === 'service-not-allowed' ? 'service' : e.error;
      // 'network' while the device is online: the browser has no speech service to reach.
      if (code === 'network' && online()) code = 'service';
      if (code === 'no-speech' || code === 'aborted') return;
      wanted = false;
      onError(code);
    };
    me.onend = () => {
      live.delete(me);
      if (!disposed && me === rec) {
        // Ending again and again the moment it starts, never hearing a word: no service behind it.
        if (wanted && !heardAny && now() - startedAt < QUICK_END_MS && ++quickEnds >= QUICK_ENDS) {
          wanted = false;
          quickEnds = 0;
          onState('stopped');
          onError('service');
        } else if (wanted) {
          if (heardAny || now() - startedAt >= QUICK_END_MS) quickEnds = 0;
          try { begin(); } catch { wanted = false; onState('stopped'); }
        } else onState('stopped');
      }
      settle();
    };
    rec = me;
    live.add(me);
    me.start();
    onState('listening');
  }

  return {
    start() {
      if (disposed) return;
      if (!R) return onError('unsupported');
      if (wanted) return;
      wanted = true;
      try { begin(); } catch (err) { wanted = false; onError(err?.name === 'NotAllowedError' ? 'denied' : 'start'); }
    },
    /** Stops listening; resolves once every recognizer has ended (its last words passed on), or after `wait` ms. */
    stop(wait = 1500) {
      wanted = false;
      try { rec?.stop(); } catch { /* already stopped */ }
      return new Promise((resolve) => {
        if (!live.size) return resolve();
        const timer = setTimeout(resolve, wait);
        ended.push(() => { clearTimeout(timer); resolve(); });
      });
    },
    /** Ends it for good: no recognizer goes on, and no more calls are made. */
    dispose() {
      wanted = false;
      disposed = true;
      for (const r of live) { try { r.abort(); } catch { /* already ended */ } }
      live.clear();
      settle();
    },
    get running() { return wanted; },
  };
}

/** Why dictation.start refused, as onError codes (anything else: 'service', no speech here). */
const START_ERRORS = {
  PERMISSION_DENIED: 'denied',
  CAPABILITY_NOT_ENABLED: 'not-enabled', // the AppsWarga admin hasn't switched speech on: not remembered
  INTERNAL_ERROR: 'start', // listening stopped before it began: try again later
};
/** Why a session ended (appswargaDictationEnd's problem), as onError codes. */
const END_ERRORS = { denied: 'denied', unavailable: 'language-not-supported', failed: 'service' };

/**
 * The same reciter over AppsWarga's dictation (bridge version 6). Each session's words arrive as
 * its whole text so far: passed on as still being heard, then settled with `done`. A session ends
 * after a pause (BRIDGE_OPTIONS.pauseFor); while running a new one is started, as the browser
 * engine does. One session at a time: started again only on the last one's end event, so an
 * older session's words never mix into a newer one's.
 */
function createBridgeReciter({ onHeard, onState = () => {}, onError = () => {}, now = () => Date.now() }) {
  const app = bridge();
  let wanted = false;
  let disposed = false;
  let open = false; // a session asked for and not yet ended: its events are ours
  let words = ''; // the open session's words so far
  let settled = false; // ... and whether they have been passed on as settled
  let heardAny = false;
  let startedAt = 0;
  let quickEnds = 0;
  let ended = []; // stop()'s waiters

  const call = async (name, options = {}) => {
    try { return await app.callHandler(name, options); } catch { return { status: 'error', code: 'INTERNAL_ERROR' }; }
  };

  function settle() {
    if (open) return;
    const list = ended;
    ended = [];
    for (const done of list) done();
  }

  function onWords(e) {
    if (disposed || !open || settled) return;
    const text = String(e.detail?.words ?? '').trim();
    if (text) { heardAny = true; quickEnds = 0; }
    words = text;
    if (e.detail?.done) {
      settled = true;
      onHeard(text, '');
    } else onHeard('', text);
  }

  function onEnd(e) {
    if (disposed || !open) return;
    open = false;
    // Its last words, if they never came as done.
    if (!settled && words) { settled = true; onHeard(words, ''); }
    const problem = e.detail?.problem ?? null;
    if (problem === 'interrupted') {
      // AppsWarga went to the background: stop quietly, the player starts again.
      wanted = false;
      onState('stopped');
    } else if (problem && problem !== 'noMatch') {
      const code = END_ERRORS[problem] ?? 'service';
      const report = wanted;
      wanted = false;
      onState('stopped');
      if (report) onError(code);
    } else if (wanted) {
      // Ending again and again the moment it starts, never hearing a word: no speech here.
      if (!heardAny && now() - startedAt < QUICK_END_MS && ++quickEnds >= QUICK_ENDS) {
        wanted = false;
        quickEnds = 0;
        onState('stopped');
        onError('service');
      } else {
        if (heardAny || now() - startedAt >= QUICK_END_MS) quickEnds = 0;
        begin();
      }
    } else onState('stopped');
    settle();
  }

  async function begin(retry = true) {
    open = true;
    words = '';
    settled = false;
    heardAny = false;
    startedAt = now();
    onState('listening');
    const reply = await call('dictation.start', BRIDGE_OPTIONS);
    if (disposed || reply?.status === 'success') return;
    open = false; // a start that answers an error sends no events
    if (reply?.code === 'BUSY' && retry && wanted) {
      // A session the page lost track of: end it, then try once more.
      await call('dictation.cancel');
      if (!disposed && wanted) return begin(false);
    }
    const report = wanted;
    wanted = false;
    onState('stopped');
    if (report) onError(START_ERRORS[reply?.code] ?? 'service');
    settle();
  }

  window.addEventListener('appswargaDictation', onWords);
  window.addEventListener('appswargaDictationEnd', onEnd);

  return {
    start() {
      if (disposed || wanted) return;
      wanted = true;
      // Still ending (stopped a moment ago): its end event starts the next session.
      if (!open) begin();
    },
    /** Stops listening; resolves once the session has ended (its last words passed on), or after `wait` ms. */
    stop(wait = 1500) {
      wanted = false;
      if (open) call('dictation.stop');
      return new Promise((resolve) => {
        if (!open) return resolve();
        const timer = setTimeout(resolve, wait);
        ended.push(() => { clearTimeout(timer); resolve(); });
      });
    },
    /** Ends it for good: the session is cancelled, and no more calls are made. */
    dispose() {
      wanted = false;
      disposed = true;
      if (open) call('dictation.cancel');
      open = false;
      window.removeEventListener('appswargaDictation', onWords);
      window.removeEventListener('appswargaDictationEnd', onEnd);
      settle();
    },
    get running() { return wanted; },
  };
}
