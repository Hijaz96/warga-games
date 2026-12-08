// Every level and the daily course: well formed, fair, and singable by a singer who is late and
// a little off key; not passable by keeping quiet; and within the board's point limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../../shared/rng.js';
import { LEVELS, STAGES, RUNGS, FLOOR_CLEAR, CEIL_CLEAR, GATE_W, makeCourse, dailyCourse, dailyLevel, gapAt, lineY, stageOf } from '../js/levels.js';
import { newRun, advance, createSinger, starsFor, maxPoints, MAX_POINTS, levelX, BIRD_R, DEFAULT_RANGE, VOICE_PRESETS, yToNote, noteToY } from '../js/rules.js';
import { noteName } from '../js/pitch.js';

const ALL = [...LEVELS.map((lv) => [lv, makeCourse(lv)]), ...['2026-12-04', '2026-12-05', '2027-01-01'].map((d) => [dailyLevel(d), dailyCourse(d)])];

function play(lv, course, input, dt = 1 / 60) {
  const r = newRun(lv, course);
  const events = [];
  for (let k = 0; k < 60 * 400 && !r.over; k++) advance(r, dt, typeof input === 'function' ? input(r) : input, events);
  return { r, events };
}

test('fifteen levels, three a stage, getting harder', () => {
  assert.equal(LEVELS.length, 15);
  for (const st of STAGES) assert.equal(LEVELS.filter((lv) => lv.stage === st.id).length, 3, st.id);
  for (let i = 1; i < LEVELS.length; i++) {
    const a = LEVELS[i - 1], b = LEVELS[i];
    assert.ok(b.gap <= a.gap && b.speed >= a.speed, `${b.name} is no easier than ${a.name}`);
  }
  for (const lv of LEVELS) assert.ok(stageOf(lv));
});

test('courses are the same every time, and every gap stays clear of the floor and ceiling', () => {
  for (const [lv, course] of ALL) {
    if (!lv.daily) assert.deepEqual(makeCourse(lv), course, lv.name);
    assert.equal(course.gates.length, lv.gates);
    for (const g of course.gates) {
      assert.ok(g.rung >= 0 && g.rung < RUNGS);
      for (let t = 0; t < 8; t += 0.1) {
        const c = gapAt(g, t);
        assert.ok(c - g.gap / 2 >= FLOOR_CLEAR - 1e-9 - g.amp, `${lv.name}: gap bottom ${c - g.gap / 2}`);
        assert.ok(c + g.gap / 2 <= 1 - CEIL_CLEAR + 1e-9 + g.amp, `${lv.name}: gap top`);
      }
    }
    for (let i = 1; i < course.gates.length; i++) assert.ok(course.gates[i].x - course.gates[i - 1].x > GATE_W * 2, 'gates don\'t overlap');
    // A note in every gap, and one between gates, except inside a corridor.
    const corridor = course.gates.filter((g) => g.tunnel).length;
    assert.equal(course.notes.length, course.gates.length * 2 - 1 - corridor);
  }
});

test('the singer\'s line threads every gap', () => {
  for (const [lv, course] of ALL) {
    for (const g of course.gates) {
      const t = g.x / course.speed;
      assert.ok(Math.abs(lineY(course, g.x) - gapAt(g, t)) < 1e-9, `${lv.name}`);
    }
  }
});

test('a singer who is 0.2 s late and a little off key finishes every level, mostly without a hit', () => {
  for (const [lv, course] of ALL) {
    let cleared = 0, hits = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { r } = play(lv, course, createSinger({ rng: mulberry32(seed) }));
      if (r.cleared) cleared++;
      hits += r.hits;
    }
    assert.equal(cleared, 4, `${lv.name}: finished ${cleared}/4`);
    assert.ok(hits <= 2, `${lv.name}: ${hits} hits in 4 runs`);
  }
});

test('a sloppier singer (0.3 s late, wobbly) still gets through the first stage, but not the last', () => {
  const sloppy = (seed) => createSinger({ lag: 0.3, lead: 0.1, wobble: 0.05, rng: mulberry32(seed) });
  for (const lv of LEVELS.slice(0, 3)) {
    let ok = 0;
    for (let seed = 1; seed <= 4; seed++) if (play(lv, makeCourse(lv), sloppy(seed)).r.cleared) ok++;
    assert.ok(ok >= 3, `${lv.name}: ${ok}/4`);
  }
  const last = LEVELS[14];
  let full = 0;
  for (let seed = 1; seed <= 4; seed++) if (starsFor(play(last, makeCourse(last), sloppy(seed)).r) === 3) full++;
  assert.ok(full <= 1, `the last level isn't easy for a sloppy singer (${full}/4 with 3 stars)`);
});

test('keeping quiet, or holding one note, fails', () => {
  for (const [lv, course] of ALL) {
    assert.equal(play(lv, course, { voiced: false }).r.cleared, false, `${lv.name}: silence`);
    for (const y of [0.25, 0.5, 0.75]) assert.equal(play(lv, course, { voiced: true, target: y }).r.cleared, false, `${lv.name}: one note at ${y}`);
  }
});

test('a perfect singer earns three stars; points stay within the board\'s limits', () => {
  for (const [lv, course] of ALL) {
    const { r } = play(lv, course, createSinger({ lag: 0.05, lead: 0.05, wobble: 0, rng: mulberry32(1) }));
    assert.equal(starsFor(r), 3, `${lv.name}: ${r.notes}/${course.notes.length} notes, ${r.hits} hits`);
    const max = maxPoints(lv, course);
    assert.ok(r.points <= max);
    assert.ok(max <= MAX_POINTS, `${lv.name}: up to ${max}`);
    // Per second (the board allows 30): the whole run takes course.finish / speed seconds.
    const perSec = max / (course.finish / course.speed);
    assert.ok(perSec < 30, `${lv.name}: ${perSec.toFixed(1)} a second`);
  }
});

test('harder levels pay more a minute: replaying an easy one isn\'t the way up the board', () => {
  // A good singer's points a minute, level by level: never more than 5% below an earlier level's.
  const rates = LEVELS.map((lv) => {
    const course = makeCourse(lv);
    const { r } = play(lv, course, createSinger({ lag: 0.15, wobble: 0.015, rng: mulberry32(7) }));
    return (r.points / r.t) * 60;
  });
  rates.forEach((rate, i) => {
    const best = Math.max(...rates.slice(0, i + 1));
    assert.ok(rate >= best * 0.95, `level ${i + 1}: ${Math.round(rate)} a minute, below ${Math.round(best)} earlier`);
  });
  assert.ok(rates[14] > rates[0] * 2, 'the last level pays over twice the first a minute');
  // ×1 at level 1, ×1.5 at 15, Cabaran Harian as level 10.
  assert.deepEqual([LEVELS[0], LEVELS[14], dailyLevel('2026-12-08')].map(levelX), [1, 1.5, 1 + 9 / 28]);
});

test('a run left at any moment stays under the board\'s 30 points a second (whole seconds, rounded up)', () => {
  for (const [lv, course] of ALL) {
    const r = newRun(lv, course);
    const sing = createSinger({ lag: 0.05, lead: 0.05, wobble: 0, rng: mulberry32(2) });
    let worst = 0;
    while (!r.over) {
      advance(r, 1 / 60, sing(r));
      worst = Math.max(worst, r.points / Math.max(1, Math.ceil(r.t)));
    }
    assert.ok(worst < 30, `${lv.name}: ${worst.toFixed(1)} a second`);
  }
});

test('the voice alone flies it: a high note lifts the bird, a low one brings it down, silence lets it sink', () => {
  const lv = LEVELS[0], course = makeCourse(lv);
  const r = newRun(lv, course);
  advance(r, 0.8, { voiced: true, target: 0.85 });
  assert.ok(r.y > 0.8, `high: ${r.y}`);
  advance(r, 0.8, { voiced: true, target: 0.2 });
  assert.ok(r.y < 0.25, `low: ${r.y}`);
  advance(r, 0.3, { voiced: true, target: 0.6 });
  advance(r, 0.5, { voiced: false });
  assert.ok(r.vy < 0, 'quiet: sinking');
  // Only a voice moves it: an input with no voice in it is the same as silence.
  const a = newRun(lv, course), b = newRun(lv, course);
  advance(a, 1, {});
  advance(b, 1, { voiced: false });
  assert.equal(a.y, b.y);
});

test('Cabaran Harian: the same course all day, a new one tomorrow', () => {
  assert.deepEqual(dailyCourse('2026-12-04'), dailyCourse('2026-12-04'));
  assert.notDeepEqual(dailyCourse('2026-12-04').gates.map((g) => g.rung), dailyCourse('2026-12-05').gates.map((g) => g.rung));
  assert.ok(BIRD_R > 0);
});

test('without calibrating, Suara biasa asks for comfortable notes: about F3 to D4, never at its edges', () => {
  assert.deepEqual(DEFAULT_RANGE, VOICE_PRESETS.biasa);
  let low = Infinity, high = -Infinity;
  for (const [, course] of ALL) {
    for (const g of course.gates) {
      for (let t = 0; t < 6; t += 0.25) {
        const m = yToNote(gapAt(g, t), DEFAULT_RANGE);
        low = Math.min(low, m);
        high = Math.max(high, m);
      }
    }
  }
  assert.ok(low >= DEFAULT_RANGE.lo + 2 && high <= DEFAULT_RANGE.hi - 1, `${noteName(low)} – ${noteName(high)}`);
  assert.ok(low >= 52 && high <= 63, `asks ${noteName(low)} – ${noteName(high)}: E3 to D#4 at most`);
  // And the mapping round-trips.
  assert.ok(Math.abs(yToNote(noteToY(57, DEFAULT_RANGE), DEFAULT_RANGE) - 57) < 1e-9);
});
