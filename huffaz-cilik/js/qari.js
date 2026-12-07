// The qari's recitation of each ayah (Syeikh Mishary Rashid Alafasy, from everyayah.com), fetched
// when played: nothing is kept in the repo. Without the network the game hides the listen
// buttons and leaves out Dengar & Sambung.
const BASE = 'https://everyayah.com/data/Alafasy_128kbps/';
const pad = (n) => String(n).padStart(3, '0');

/** The file of surah `s`, ayah `a` (Al-Fatihah 1:1 is the basmalah). */
export const audioUrl = (s, a) => `${BASE}${pad(s)}${pad(a)}.mp3`;

let current = null;
let failures = 0;
let next = null; // the ayah fetched ahead (preloadAyah), kept until played or replaced
let onChange = () => {};

/** Whether the qari can be heard: online, and the files haven't failed again and again. */
export const qariAvailable = () => (typeof navigator === 'undefined' || navigator.onLine !== false) && failures < 3;

/** Called with true while the qari recites, false when they stop. */
export const onQari = (fn) => { onChange = fn; };

export function stopQari() {
  if (!current) return;
  const a = current;
  current = null;
  a.pause();
  a.removeAttribute('src');
  a.load();
  a.dispatchEvent(new Event('stopped'));
  onChange(false);
}

/**
 * The browser refused to start the sound without a tap (autoplay): the file is fine, so it is
 * not a failure; the player taps Dengar instead.
 */
export const isBlocked = (err) => err?.name === 'NotAllowedError';

/** Fetches an ayah ahead (the next question's), so it starts at once when played. */
export function preloadAyah(s, a) {
  if (!qariAvailable() || typeof Audio === 'undefined') return;
  const src = audioUrl(s, a);
  if (next?.src === src) return;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = src;
  next = { src, audio };
}

/**
 * Plays one ayah; resolves when it ends (or is stopped), rejects if it can't be played (an error
 * with isBlocked(err) when only autoplay was refused).
 */
export function playAyah(s, a) {
  stopQari();
  const src = audioUrl(s, a);
  const audio = next?.src === src ? next.audio : new Audio(src);
  if (next?.src === src) next = null;
  audio.preload = 'auto';
  current = audio;
  onChange(true);
  return new Promise((resolve, reject) => {
    const done = (ok, err) => {
      audio.onended = audio.onerror = null;
      if (current === audio) {
        current = null;
        onChange(false);
      }
      if (ok) resolve();
      else reject(err);
    };
    audio.onended = () => { failures = 0; done(true); };
    audio.onerror = () => { failures++; done(false, new Error('audio')); };
    audio.addEventListener('stopped', () => done(true), { once: true });
    // Only a file that couldn't be had counts towards turning the qari off (qariAvailable).
    audio.play().catch((err) => { if (current === audio && !isBlocked(err)) failures++; done(false, err); });
  });
}

/** Plays ayat one after another (the basmalah first when `withBasmalah`); stops early when stopped. */
export async function playAyat(s, list, { withBasmalah = false, onAyah = () => {} } = {}) {
  const token = {};
  playAyat.token = token;
  if (withBasmalah) {
    onAyah(0);
    await playAyah(1, 1);
    if (playAyat.token !== token) return;
  }
  for (const a of list) {
    if (playAyat.token !== token) return;
    onAyah(a);
    await playAyah(s, a);
  }
  onAyah(null);
}

/** Stops a playAyat run too. */
export function stopAll() {
  playAyat.token = null;
  stopQari();
}
