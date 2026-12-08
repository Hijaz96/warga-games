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
};

export function storeGet(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
export function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* unavailable */ } }

export const settings = () => ({ sound: true, guru: 'ustaz', level: 'mudah', micOk: false, meaning: false, ...storeGet(K.settings, {}) });
export const saveSetting = (patch) => storeSet(K.settings, { ...settings(), ...patch });
export const progress = () => storeGet(K.progress, {});
export const stats = () => ({ played: 0, best: 0, ...storeGet(K.stats, {}) });
export const todaysDaily = () => { const d = storeGet(K.daily, null); return d?.date === todayKL() ? d : null; };
