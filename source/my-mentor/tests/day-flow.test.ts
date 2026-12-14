import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  BREATH, QUOTES, STUCK, addDays, calmRow, calmWeek, cycleSec, goodOf, goodRow, goodStreak, missionOf, missionRow, phaseAt, quoteFor, shutdownOf, shutdownOpen,
  shutdownRow, startDone, startSteps, stuckRow, stuckWeek,
} from '../src/lib/day-flow.ts';
import { LESSONS, lessonFor } from '../src/lib/wisdom.ts';
import { PRESETS } from '../src/lib/focus.ts';

const T = '2026-12-14';
const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });

test('quote of the day rotates and is stable for a date', () => {
  assert.deepEqual(quoteFor(T), quoteFor(T));
  assert.notDeepEqual(quoteFor(T), quoteFor(addDays(T, 1)));
  const seen = new Set(Array.from({ length: QUOTES.length }, (_, i) => quoteFor(addDays(T, i)).en));
  assert.equal(seen.size, QUOTES.length);
});

test('addDays crosses months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('mission: empty until written, trimmed and capped', () => {
  assert.equal(missionOf({}), null);
  const cols = put({}, missionRow('  Build ABCO and our home  '));
  assert.equal(missionOf(cols), 'Build ABCO and our home');
  assert.equal((missionRow('x'.repeat(300)).text as string).length, 160);
  assert.equal(missionOf(put({}, missionRow('   '))), null);
});

test('3 good things: clean, max 3, streak skips an unwritten today', () => {
  const r = goodRow(T, [' tea ', '', 'walk', 'call', 'extra']);
  assert.deepEqual(r.items, ['tea', 'walk', 'call']);
  let cols: any = put({}, goodRow(addDays(T, -1), ['a']));
  cols = put(cols, goodRow(addDays(T, -2), ['b']));
  assert.equal(goodStreak(cols, T), 2);
  cols = put(cols, goodRow(T, ['c']));
  assert.equal(goodStreak(cols, T), 3);
  assert.deepEqual(goodOf(cols, T), ['c']);
  assert.equal(goodStreak({}, T), 0);
});

test('shutdown row round-trips and opens at 17:00', () => {
  const cols = put({}, shutdownRow({ date: T, done: 'Filed reply', moved: 'Book chapter', tomorrow: ' Draft chapter 3 ' }));
  assert.deepEqual(shutdownOf(cols, T), { date: T, done: 'Filed reply', moved: 'Book chapter', tomorrow: 'Draft chapter 3' });
  assert.equal(shutdownOf(cols, addDays(T, 1)), null);
  assert.equal(shutdownOpen(16), false);
  assert.equal(shutdownOpen(17), true);
});

test('start my day counts only real actions', () => {
  const none = startSteps({ moodSet: false, oneThingSet: false, habitDone: false, waterDone: false, goalTouched: false });
  assert.equal(none.length, 5);
  assert.equal(startDone(none), 0);
  const some = startSteps({ moodSet: true, oneThingSet: true, habitDone: false, waterDone: true, goalTouched: false });
  assert.equal(startDone(some), 3);
});

test('stuck check: every reason has a fix and a small start; weekly count', () => {
  for (const s of STUCK) {
    assert.ok(s.fix.en && s.fix.hi && s.label.hi);
    assert.ok(s.min <= 5);
  }
  let cols: any = put({}, stuckRow('a', T, 'big', 'GST reply'));
  cols = put(cols, stuckRow('b', addDays(T, -2), 'big', ''));
  cols = put(cols, stuckRow('c', addDays(T, -9), 'fear', ''));
  assert.deepEqual(stuckWeek(cols, T), { big: 2 });
});

test('2-minute start is the first focus preset', () => {
  assert.equal(PRESETS[0].key, 'starter');
  assert.equal(PRESETS[0].min, 2);
});

test('breathing phases follow 4-4-6 and wrap', () => {
  assert.equal(cycleSec, 14);
  assert.deepEqual(phaseAt(0), { index: 0, left: 4, cycle: 0 });
  assert.equal(phaseAt(4).index, 1);
  assert.equal(phaseAt(8).index, 2);
  assert.equal(phaseAt(13).left, 1);
  assert.deepEqual(phaseAt(14), { index: 0, left: 4, cycle: 1 });
  assert.equal(phaseAt(-5).index, 0);
  assert.equal(BREATH.length, 3);
});

test('calm week counts each session once, even after the mood update', () => {
  let cols: any = put({}, calmRow('s1', T, 3, 2, null));
  cols = put(cols, calmRow('s1', T, 3, 2, 4));
  cols = put(cols, calmRow('s2', addDays(T, -1), 1, null, null));
  assert.deepEqual(calmWeek(cols, T), { sessions: 2, minutes: 4 });
});

test('book lessons: 30 with ids unique and every one has an action in both languages', () => {
  assert.ok(LESSONS.length >= 30);
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const l of LESSONS) assert.ok(l.idea.en && l.idea.hi && l.action.en && l.action.hi && l.source);
  assert.ok(LESSONS.some((l) => l.id.startsWith('gottman')));
  assert.equal(lessonFor(-1).id, LESSONS[LESSONS.length - 1].id);
});
