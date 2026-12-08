// What Huffaz Cilik keeps on the phone (localStorage): settings, each surah's progress, the
// streak, today's Cabaran Harian and the totals. Shared by the written round (main.js) and the
// oral test (oral.js).
import { todayKL } from '../../shared/rng.js';

export const K = {
  settings: 'huffaz-cilik.settings',
  progress: 'huffaz-cilik.progress',
  streak: 'huffaz-cilik.streak',
  daily: 'huffaz-cilik.daily',
  stats: 'huffaz-cilik.stats',
  rounds: 'huffaz-cilik.rounds',
  // A round put aside (Jeda, or the app closed mid-round), to go on later: one written round, and
  // today's Cabaran Harian on its own.
  paused: 'huffaz-cilik.paused',
  pausedDaily: 'huffaz-cilik.pausedDaily',
};

export function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
export function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }
export function storeDel(key) { try { localStorage.removeItem(key); } catch { /* unavailable */ } }

// Suasana starts off: a sound in the background is the player's (or the teacher's) choice to make,
// not something an update turns on in a class. The teacher's murmur (voice) is on, with its own switch.
export const settings = () => ({ sound: true, voice: true, ambience: false, guru: 'ustaz', level: 'mudah', micOk: false, meaning: false, ...storeGet(K.settings, {}) });
export const saveSetting = (patch) => storeSet(K.settings, { ...settings(), ...patch });
export const progress = () => storeGet(K.progress, {});
export const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });
/** Rounds played today on each set of surahs (by `scopeKey`), for the repeat rule (rules.js roundX). */
export const roundsToday = () => { const d = storeGet(K.rounds, null); return d?.date === todayKL() ? d.counts ?? {} : {}; };
export const countRound = (key) => { const counts = roundsToday(); counts[key] = (counts[key] ?? 0) + 1; storeSet(K.rounds, { date: todayKL(), counts }); };
export const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };
