// Scoring. The score is sent to arked_record (hub repo, supabase/arked.sql), which caps it with
// teka-kata's max_points / max_points_per_sec; keep those in step if the formula changes.

/** Score multiplier (percent) for 0, 1 and 2 mistakes. Three mistakes ends the game. */
export const MISTAKE_PCT = [100, 70, 40];
export const POINTS_PER_LETTER = 50;
export const PAR_SECONDS_PER_LETTER = 8;
export const POINTS_PER_SECOND_SAVED = 10;
/**
 * A Main Bebas phrase already solved on this device: 10 a letter and no time bonus, so typing a
 * phrase from memory (about 500 a minute) earns less than decoding a new one (700–1,800).
 */
export const REPEAT_POINTS_PER_LETTER = 10;

export function computeScore(hidden, seconds, mistakes, { repeat = false } = {}) {
  if (!(mistakes >= 0 && mistakes < MISTAKE_PCT.length)) return 0;
  const base = hidden * (repeat ? REPEAT_POINTS_PER_LETTER : POINTS_PER_LETTER);
  const timeBonus = repeat ? 0 : Math.max(0, hidden * PAR_SECONDS_PER_LETTER - seconds) * POINTS_PER_SECOND_SAVED;
  return Math.floor(((base + timeBonus) * MISTAKE_PCT[mistakes] + 50) / 100);
}

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
