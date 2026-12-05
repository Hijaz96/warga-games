// Listening to a recitation: the browser's speech recognition in Arabic (Web Speech API). It hears
// words, not tajwid, so the oral test checks what was recited and in what order. Where there is no
// recognition (many in-app browsers) or the microphone is refused, the game offers Semak Sendiri.
//
// createReciter() hides which recognizer is used, so another (such as a Quran speech model in the
// page) could take its place without the screen changing.

const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);

/** Whether this browser can listen at all. */
export const speechSupported = () => Boolean(Recognition());

/**
 * Starts listening when start() is called (from a tap). onHeard(finalText, interimText) gets the
 * words newly settled since the last call and the words still being heard; onState('listening' |
 * 'stopped'); onError('denied' | 'no-speech' | 'network' | 'unsupported' | other). Recognition
 * stops by itself after a silence; while running it is started again at once.
 */
export function createReciter({ onHeard, onState = () => {}, onError = () => {}, lang = 'ar-SA' }) {
  const R = Recognition();
  let rec = null;
  let wanted = false;
  let settled = 0; // results of this session already passed on as final

  function begin() {
    rec = new R();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    settled = 0;
    rec.onresult = (e) => {
      let fresh = '';
      let interim = '';
      for (let i = settled; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal && i === settled) {
          fresh += ` ${r[0].transcript}`;
          settled = i + 1;
        } else interim += ` ${r[0].transcript}`;
      }
      onHeard(fresh.trim(), interim.trim());
    };
    rec.onerror = (e) => {
      const code = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error;
      if (code === 'no-speech' || code === 'aborted') return;
      wanted = false;
      onError(code);
    };
    rec.onend = () => {
      if (wanted) {
        try { begin(); } catch { wanted = false; onState('stopped'); }
        return;
      }
      onState('stopped');
    };
    rec.start();
    onState('listening');
  }

  return {
    start() {
      if (!R) return onError('unsupported');
      if (wanted) return;
      wanted = true;
      try { begin(); } catch (err) { wanted = false; onError(err?.name === 'NotAllowedError' ? 'denied' : 'start'); }
    },
    stop() {
      wanted = false;
      try { rec?.stop(); } catch { /* already stopped */ }
    },
    get running() { return wanted; },
  };
}
