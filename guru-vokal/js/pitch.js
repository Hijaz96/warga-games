// Guru Vokal's ear: the pitch of a sung or hummed note from a frame of microphone samples (YIN,
// de Cheveigné & Kawahara 2002), and a tracker that turns those frame readings into a steady note
// for the bird: it gates out silence and noise, ignores the odd octave slip, and holds the note
// through a short breath. Pure functions on Float32Arrays, so tests/pitch.test.mjs can feed it
// made-up voices.

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** A frequency as a MIDI note number (69 = A4 = 440 Hz; one per semitone), and back. */
export const hzToMidi = (hz) => 69 + 12 * Math.log2(hz / 440);
export const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);
/** "A3", "C#4": the nearest note's name. */
export function noteName(m) {
  const r = Math.round(m);
  return `${NAMES[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`;
}

/** The voice's range: below 70 Hz is rumble, above 1 kHz a whistle. */
export const MIN_HZ = 70;
export const MAX_HZ = 1000;

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

/**
 * YIN on one frame. Above 30 kHz the frame is halved first (a voice's fundamental stays under
 * 1 kHz), which quarters the work. `scratch` ({}) keeps its arrays between calls. Returns
 * { hz, clarity }: clarity near 1 is a clean periodic sound, under ~0.8 noise or a breath.
 */
export function yin(buf, sampleRate, { minHz = MIN_HZ, maxHz = MAX_HZ, threshold = 0.12, scratch = {} } = {}) {
  let x = buf, sr = sampleRate;
  if (sr > 30000) {
    const n = buf.length >> 1;
    if (scratch.half?.length !== n) scratch.half = new Float32Array(n);
    x = scratch.half;
    for (let i = 0; i < n; i++) x[i] = 0.5 * (buf[2 * i] + buf[2 * i + 1]);
    sr /= 2;
  }
  const W = x.length >> 1;
  const tMin = Math.max(2, Math.floor(sr / maxHz));
  const tMax = Math.min(W - 2, Math.ceil(sr / minHz));
  if (scratch.d?.length !== tMax + 2) scratch.d = new Float32Array(tMax + 2);
  const d = scratch.d;
  // The difference function d(τ) and its cumulative mean normalised form d'(τ), in place.
  d[0] = 1;
  let run = 0;
  for (let t = 1; t <= tMax + 1; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const v = x[i] - x[i + t];
      s += v * v;
    }
    run += s;
    d[t] = run > 0 ? (s * t) / run : 1;
  }
  // The first dip under the threshold, followed down to its bottom; failing that, the lowest.
  let tau = -1;
  for (let t = tMin; t <= tMax; t++) {
    if (d[t] < threshold) {
      while (t + 1 <= tMax && d[t + 1] < d[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    tau = tMin;
    for (let t = tMin + 1; t <= tMax; t++) if (d[t] < d[tau]) tau = t;
  }
  // A parabola through the dip and its neighbours places it between samples.
  const a = d[tau - 1], b = d[tau], c = d[tau + 1];
  const den = a - 2 * b + c;
  const shift = den > 0 ? (0.5 * (a - c)) / den : 0;
  const period = tau + (Math.abs(shift) < 1 ? shift : 0);
  return { hz: sr / period, clarity: Math.max(0, Math.min(1, 1 - b)) };
}

/**
 * Turns frame readings into the note the player is singing. update(reading, level, dt) takes a
 * yin() result (or null), the frame's RMS level and the seconds since the last frame; it returns
 * { voiced, midi, hz }. A frame counts as voice when it is louder than the room (a noise floor
 * that follows the quiet between notes) and clear enough. A sudden octave leap must last a few
 * frames before it's believed (YIN sometimes slips an octave). A median of three and a light
 * smoothing steady the note, and a short gap (a breath, a consonant) keeps the last note.
 */
export function createTracker({ minClarity = 0.8, hold = 0.14, smoothing = 0.045 } = {}) {
  let floor = 0.004; // the room's level
  let smooth = null; // the steady note (MIDI)
  let lastVoiced = Infinity; // seconds since the last voiced frame
  let leap = 0; // frames in a row an octave away
  const recent = [];
  const out = { voiced: false, midi: null, hz: null, level: 0 };

  function result(voiced) {
    out.voiced = voiced && smooth !== null;
    out.midi = smooth;
    out.hz = smooth === null ? null : midiToHz(smooth);
    return out;
  }

  return {
    update(reading, level, dt) {
      out.level = level;
      const loud = level > Math.max(0.006, floor * 2.5);
      const clear = reading && reading.clarity >= minClarity && reading.hz >= MIN_HZ && reading.hz <= MAX_HZ;
      if (!loud || !clear) {
        // The room: the floor follows it down quickly and up slowly.
        if (!loud) floor += (level - floor) * (level < floor ? 0.3 : 0.02);
        floor = Math.min(0.05, Math.max(0.0008, floor));
        lastVoiced += dt;
        return result(lastVoiced <= hold);
      }
      let m = hzToMidi(reading.hz);
      if (smooth !== null && lastVoiced <= hold * 3) {
        const jump = Math.abs(m - smooth);
        if (jump > 10.5 && jump < 13.5 && ++leap < 4) m = smooth; // an octave slip, most likely
        else if (jump <= 10.5 || jump >= 13.5) leap = 0;
      } else {
        recent.length = 0;
        leap = 0;
        smooth = null;
      }
      recent.push(m);
      if (recent.length > 3) recent.shift();
      const med = [...recent].sort((p, q) => p - q)[recent.length >> 1];
      smooth = smooth === null ? med : smooth + (med - smooth) * (1 - Math.exp(-dt / smoothing));
      lastVoiced = 0;
      return result(true);
    },
    /** The note as it stands, without a new reading (the game's own sound is playing). */
    hold(dt) {
      lastVoiced += dt * 0.25; // a held note isn't dropped while the speaker drowns it
      return result(lastVoiced <= hold);
    },
    reset() {
      smooth = null;
      recent.length = 0;
      lastVoiced = Infinity;
      leap = 0;
    },
    get floor() { return floor; },
  };
}
