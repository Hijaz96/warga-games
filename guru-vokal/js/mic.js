// The microphone: asked for only when a round starts, read once a frame through an AnalyserNode,
// and closed whenever the game isn't on screen (pause, the result, another app), so it is never
// left open. Echo cancellation, noise suppression and automatic gain are off: they flatten or cut
// a held note. Errors come back with a `kind` the page explains: unsupported · denied · none ·
// timeout (no answer: a web view that never asks the player) · error. Nothing here waits forever.
import { yin, rms, createTracker } from './pitch.js';

export const micSupported = () => Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext !== false;

/**
 * How long to wait for the permission answer, and for the audio to wake. Inside AppsWarga the
 * first answer is the phone's own prompt, which a player may read slowly: longer there. A web
 * view that never asks still gives up after 8 s.
 */
export const askMs = (inApp) => (inApp ? 20000 : 8000);
const WAKE_MS = 1000;

// ---------- where the game runs: a browser, or AppsWarga's web view ----------

/**
 * AppsWarga grants a page the microphone from bridge 6 (AppsWarga 1.8.13), when the admin's
 * `microphone` switch is on for the mini-app (the Arked Warga hub). getAppInfo lists the switches.
 */
export const APP_MIC_VERSION = 6;

/** { app: false } in a browser; in AppsWarga { app: true, version, capabilities (null if unknown) }. */
export async function micHost() {
  const bridge = window.appswarga;
  if (!bridge?.ready) return { app: false };
  const host = { app: true, version: Number(bridge.version) || 0, capabilities: null };
  try {
    const reply = await Promise.race([bridge.callHandler('getAppInfo'), new Promise((r) => setTimeout(r, 3000))]);
    const caps = reply?.status === 'success' ? reply.data?.capabilities : null;
    if (Array.isArray(caps)) host.capabilities = caps;
  } catch { /* an older app: unknown */ }
  return host;
}

/** Inside AppsWarga, the microphone surely refused before asking: too old, or switched off. */
export function appMicBlocked(host) {
  if (!host?.app) return null;
  if (host.version < APP_MIC_VERSION) return 'old';
  if (host.capabilities && !host.capabilities.includes('microphone')) return 'off';
  return null;
}

/**
 * What to tell the player when the microphone can't be opened (err.kind from openMic), where the
 * game runs (`host`, from micHost).
 */
export function micMessage(err, host = { app: false }) {
  const kind = err?.kind;
  if (host.app && kind !== 'none') {
    const blocked = appMicBlocked(host);
    if (blocked === 'old') return 'Kemas kini AppsWarga ke versi terkini untuk bermain Guru Vokal dengan suara.';
    if (blocked === 'off') return 'Mikrofon belum dihidupkan untuk Arked Warga dalam AppsWarga. Guru Vokal dimainkan dengan suara sahaja: cuba buka dalam Chrome atau Safari.';
    if (kind === 'denied') return 'Kebenaran mikrofon ditolak. Benarkan mikrofon untuk AppsWarga dalam Tetapan telefon, kemudian tekan Mula semula.';
    if (kind === 'timeout') return 'Mikrofon tidak menjawab. Benarkan mikrofon untuk AppsWarga dalam Tetapan telefon, kemudian tekan Mula semula.';
  }
  return {
    unsupported: 'Pelayar atau aplikasi ini tidak membenarkan mikrofon. Guru Vokal dimainkan dengan suara sahaja: cuba buka dalam Chrome atau Safari.',
    denied: 'Kebenaran mikrofon ditolak. Benarkan mikrofon dalam tetapan pelayar, kemudian tekan Mula semula.',
    none: 'Tiada mikrofon ditemui pada peranti ini. Guru Vokal dimainkan dengan suara sahaja.',
    timeout: 'Mikrofon tidak menjawab. Benarkan mikrofon untuk pelayar atau aplikasi ini, kemudian tekan Mula semula.',
  }[kind] ?? `Mikrofon tidak dapat dibuka (${err?.message ?? 'ralat'}). Tekan Mula untuk cuba lagi.`;
}
const within = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('late'), ms))]);

/** Opens the microphone on the audio context `ctx`. Resolves to { sample(dt), suppress(ms), close() }. */
export async function openMic(ctx) {
  if (!micSupported() || !ctx) throw Object.assign(new Error('Pelayar ini tidak membenarkan mikrofon.'), { kind: 'unsupported' });
  let stream;
  const asking = navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
  });
  try {
    stream = await within(asking, askMs(Boolean(window.appswarga?.ready)));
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
