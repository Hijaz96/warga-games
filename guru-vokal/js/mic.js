// The microphone: asked for only when a round starts, read once a frame through an AnalyserNode,
// and closed whenever the game isn't on screen (pause, the result, another app), so it is never
// left open. Echo cancellation, noise suppression and automatic gain are off: they flatten or cut
// a held note. Errors come back with a `kind` the page explains: unsupported · denied · none ·
// timeout (no answer: a web view that never asks the player) · error. Nothing here waits forever.
import { yin, rms, createTracker } from './pitch.js';

export const micSupported = () => Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext !== false;

/** How long to wait for the permission answer, and for the audio to wake. */
const ASK_MS = 8000;
const WAKE_MS = 1000;
const within = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('late'), ms))]);

/** Opens the microphone on the audio context `ctx`. Resolves to { sample(dt), suppress(ms), close() }. */
export async function openMic(ctx) {
  if (!micSupported() || !ctx) throw Object.assign(new Error('Pelayar ini tidak membenarkan mikrofon.'), { kind: 'unsupported' });
  let stream;
  const asking = navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
  });
  try {
    stream = await within(asking, ASK_MS);
  } catch (err) {
    const kind = err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied'
      : err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError' || err?.name === 'NotReadableError' ? 'none' : 'error';
    throw Object.assign(new Error(err?.message || 'Mikrofon tidak dapat dibuka.'), { kind });
  }
  if (stream === 'late') {
    // No answer: give up, and if it opens after all, close it straight away.
    asking.then((late) => { for (const t of late.getTracks()) t.stop(); }, () => {});
    throw Object.assign(new Error('Mikrofon tidak menjawab.'), { kind: 'timeout' });
  }
  if (ctx.state !== 'running') await within(ctx.resume().catch(() => {}), WAKE_MS);
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;
  // Some browsers only run a node that leads to the speakers: through a silent gain, then.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(analyser).connect(mute).connect(ctx.destination);
  const buf = new Float32Array(analyser.fftSize);
  const scratch = {};
  const tracker = createTracker();
  let quietUntil = 0, closed = false, lost = false;
  // A call, another app or the system can take the microphone away mid-run.
  for (const t of stream.getAudioTracks()) t.addEventListener('ended', () => { lost = true; });
  return {
    sampleRate: ctx.sampleRate,
    /** Reads the latest frame: { voiced, midi, hz, level }. */
    sample(dt) {
      if (closed) return { voiced: false, midi: null, hz: null, level: 0 };
      if (performance.now() < quietUntil) return tracker.hold(dt);
      analyser.getFloatTimeDomainData(buf);
      const level = rms(buf);
      return tracker.update(level > 0.002 ? yin(buf, ctx.sampleRate, { scratch }) : null, level, dt);
    },
    /** Don't listen for `ms`: the game's own sound is playing and would be heard. */
    suppress(ms) { quietUntil = Math.max(quietUntil, performance.now() + ms); },
    get live() { return !closed && !lost && stream.getAudioTracks().some((t) => t.readyState === 'live'); },
    close() {
      if (closed) return;
      closed = true;
      for (const t of stream.getTracks()) t.stop();
      try { source.disconnect(); analyser.disconnect(); mute.disconnect(); } catch { /* gone */ }
    },
  };
}
