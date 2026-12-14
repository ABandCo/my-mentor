import assert from 'node:assert/strict';
import { test } from 'node:test';

import { WIDGET_LIMITS, buildWidgetPayload, clip, widgetDate } from '../src/lib/widget-payload.ts';

test('widget date: date key becomes a short day label; anything else passes through', () => {
  assert.equal(widgetDate('2026-12-14'), 'Mon 14 Dec');
  assert.equal(widgetDate('2027-01-01'), 'Fri 1 Jan');
  assert.equal(widgetDate('today'), 'today');
});

test('clip: collapses spaces, cuts long text with an ellipsis', () => {
  assert.equal(clip('  Drink   water ', 20), 'Drink water');
  assert.equal(clip('abcdefghij', 5), 'abcd…');
  assert.equal(clip(null, 5), '');
});

test('widget payload: limits lists to 12 habits and 4 goals, drops empty names, keeps order', () => {
  const habits = Array.from({ length: 15 }, (_, i) => ({ name: `Habit ${i + 1}`, done: i % 2 === 0 }));
  const goals = Array.from({ length: 6 }, (_, i) => ({ title: `Goal ${i + 1}`, pct: i * 20, closer: 'yes' }));
  const p = buildWidgetPayload({ today: '2026-12-14', habits: [{ name: '   ' }, ...habits], goals: [{ title: '' }, ...goals] });
  assert.equal(p.habits.length, WIDGET_LIMITS.habits);
  assert.equal(p.habits[0].name, 'Habit 1');
  assert.equal(p.habits[0].done, true);
  assert.equal(p.habits[1].done, false);
  assert.equal(p.goals.length, WIDGET_LIMITS.goals);
  assert.equal(p.goals[0].title, 'Goal 1');
  assert.equal(p.date, 'Mon 14 Dec');
  assert.equal(p.day, '2026-12-14');
});

test('widget payload: cleans percentages and closer values, trims long text, optional parts left out', () => {
  const p = buildWidgetPayload({
    today: '2026-12-14',
    line: 'x'.repeat(500),
    oneThing: { text: 'File the GSTAT appeal for client A', done: true },
    habits: [{ name: 'Walk', emoji: '🚶', done: null }],
    goals: [
      { title: 'Billing ₹10L', pct: 42.4, closer: 'yes' },
      { title: 'Gym', pct: 140, closer: 'maybe' },
      { title: 'Read', pct: Number.NaN, closer: null },
      { title: 'Save', pct: -5, closer: 'small' },
    ],
  });
  assert.deepEqual(p.goals.map((g) => g.pct), [42, 100, null, 0]);
  assert.deepEqual(p.goals.map((g) => g.closer), ['yes', null, null, 'small']);
  assert.equal(p.line!.length, WIDGET_LIMITS.line);
  assert.ok(p.line!.endsWith('…'));
  assert.deepEqual(p.oneThing, { text: 'File the GSTAT appeal for client A', done: true });
  assert.deepEqual(p.habits[0], { name: 'Walk', emoji: '🚶', done: false });
  const empty = buildWidgetPayload({ today: '2026-12-14', oneThing: { text: '  ' } });
  assert.equal(empty.oneThing, undefined);
  assert.equal(empty.line, undefined);
  assert.deepEqual(empty.habits, []);
  assert.deepEqual(empty.goals, []);
  // The Kotlin widget reads it with org.json: it must survive a JSON round trip unchanged.
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
});
