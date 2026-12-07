// Listening to a recitation: the browser's speech recognition in Arabic (Web Speech API). It hears
// words, not tajwid, so the oral test checks what was recited and in what order. Where there is no
// recognition (many in-app browsers) or the microphone is refused, the game offers Semak Sendiri.
//
// createReciter() hides which recognizer is used, so another (such as a Quran speech model in the
// page) could take its place without the screen changing.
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

/** Whether this browser can listen at all. */
export const speechSupported = () => Boolean(Recognition());

/**
 * Starts listening when start() is called (from a tap). onHeard(finalText, interimText) gets the
 * words newly settled since the last call and the words still being heard; onState('listening' |
 * 'stopped'); onError('denied' | 'network' (offline) | 'service' (no speech service in this
 * browser) | 'language-not-supported' | 'audio-capture' | 'unsupported' | other). Recognition
 * stops by itself after a silence; while running it is started again at once.
 *
 * Each recognizer keeps its own count of settled results, and only the newest may start listening
 * again: one stopped and started at once ends a moment later, and must not start a second session.
 * stop() resolves once the recognizer has ended, so the final words it hands over on stopping are
 * passed on first (or after `wait` ms, if it never says). dispose() ends it all, with no more calls.
 */
export function createReciter({ onHeard, onState = () => {}, onError = () => {}, lang = 'ar-SA', now = () => Date.now(), online = () => typeof navigator === 'undefined' || navigator.onLine !== false }) {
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
