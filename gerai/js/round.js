// Gerai Siswa: the round's small decisions, kept out of main.js (which has the DOM) so tests can
// check them. A round is { daily, phase: 'ready'|'running'|'paused'|'over', g } with g from
// rules.js; 'ready' means its start card is still showing, 'between' a cleared level's card.
import { LAUK, matches, trayEmpty, patienceLeft } from './rules.js';

/** Opening the stall from the start card uses today's one Cabaran Harian try. */
export const usesDailyTry = (round, from) => round.daily && from === 'ready';

/** Whether a Cabaran Harian try is under way, so leaving must ask first and then counts. */
export const dailyUnderWay = (round) => round.daily && !round.g.over && round.phase !== 'ready';

/**
 * Leaving the game screen records the round when it has ended, when it is a started Cabaran
 * Harian (one opened only to its card isn't), or when Main Bebas has points.
 */
export const recordsOnLeave = (round) =>
  round.g.over || (round.daily && round.phase !== 'ready') || round.g.score > 0;

/** Whether this score has just passed the player's best (there must be a best to pass). */
export const passesBest = (best, before, after) => best > 0 && before <= best && after > best;

/** How many orders the first round's hints last. */
export const TEACH_UNTIL = 3;

/** The paying customer at the counter with the least patience left (never a scammer): their slot, or -1. */
export function mostUrgent(g) {
  let best = -1;
  g.counter.forEach((c, i) => {
    if (c && c.trait !== 'scam' && (best < 0 || patienceLeft(c) < patienceLeft(g.counter[best]))) best = i;
  });
  return best;
}

/**
 * For a first-timer, what to tap next: a station ('nasi', 'telur', …), 'bin' to start again, or
 * 'slot:<n>' to hand the tray to the customer there. Null when there's nothing to do. The tray is
 * matched to a customer who wants it if any; else it works on the most impatient customer.
 * Scammers are always left alone.
 */
export function teachHint(g) {
  if (g.over || g.stage !== 'play') return null;
  const { tray } = g;
  if (!trayEmpty(tray)) {
    const ready = g.counter.findIndex((c) => c && c.trait !== 'scam' && matches(c.order, tray));
    if (ready >= 0) return `slot:${ready}`;
  }
  const slot = mostUrgent(g);
  if (slot < 0) return null;
  const { order } = g.counter[slot];
  // Something on the tray they didn't ask for: start again.
  const extra = (tray.nasi && !order.nasi) || tray.lauk.some((k) => !order.lauk.includes(k)) || (tray.air && tray.air !== order.air);
  if (extra) return 'bin';
  const lauk = LAUK.find((k) => order.lauk.includes(k) && !tray.lauk.includes(k));
  if (lauk) return lauk;
  if (order.nasi && !tray.nasi) return 'nasi';
  if (order.air && tray.air !== order.air) return order.air;
  return `slot:${slot}`;
}
