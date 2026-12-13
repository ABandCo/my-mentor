import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  HABIT_PACKS, MAX_FOCUS_GOALS, OBSTACLES, SOURCES, TEMPLATES, buildGoal, completeAction, habitDoneInWeek, habitLoadHint, isAuto, missingFrom, nextMilestone, reviewDue, reviewRow, reviewsOf, withAuto, type StudioGoal,
} from '../src/lib/goal-studio.ts';
import { APPS, CANNOT_COUNT_REELS, DEFAULT_LIMIT, TRIGGERS, cfgOf, cfgRow, dayTotal, loggedOn, mentorLine, minutesOn, reclaim, reclaimLine, screenRow, weekOf } from '../src/lib/screen-time.ts';

const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });
const T = '2026-12-13';
const goal = (o: Partial<StudioGoal> = {}): StudioGoal => ({ id: 'g1', createdAt: `${T}T00:00:00Z`, updatedAt: '', title: 'Bill 10L', area: 'practice', horizon: 'month', status: 'active', target: 100, current: 0, unit: '₹', ...o }) as StudioGoal;
const input = (o: any = {}) => ({ today: T, title: 'Gym 12 times this month', area: 'health', horizon: 'month' as const, target: 12, unit: 'sessions', source: 'habit_done' as const, why: 'Energy', obstacle: 'tired', ifThen: 'If tired, then 5-minute version', firstAction: 'Pick 3 gym days', habit: { name: 'Gym', emoji: '🏋️', min: 'Put your shoes on and go' }, id: 'g1', actionId: 'a1', habitId: 'h1', focusCount: 0, ...o });

test('wizard: builds a specific goal with a deadline, why, obstacle plan, first action and a linked tiny habit', () => {
  const r = buildGoal(input());
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.goal.title, 'Gym 12 times this month');
  assert.equal(r.goal.target, 12);
  assert.equal(r.goal.due, '2027-01-12', 'month window from today');
  assert.deepEqual(r.goal.habitIds, ['h1']);
  assert.equal(r.goal.focus, true);
  assert.equal(r.goal.ifThen, 'If tired, then 5-minute version');
  assert.equal(r.plannerItem!.goalId, 'g1');
  assert.equal(r.plannerItem!.date, T);
  assert.equal(r.plannerItem!.priority, 'high');
  assert.equal(r.habit!.meta.minVersion, 'Put your shoes on and go');
  assert.match(String(r.habit!.meta.purpose), /Gym 12 times/);
});

test('wizard refuses vague goals; custom deadline must be in the future; at most 3 focus goals', () => {
  assert.equal(buildGoal(input({ title: 'abc' })).ok, false);
  assert.equal(buildGoal(input({ target: undefined, firstAction: '' })).ok, false, 'no number and no action');
  assert.equal(buildGoal(input({ target: undefined, firstAction: 'Write the plan' })).ok, true, 'an action is enough');
  const past = buildGoal(input({ due: '2026-01-01' })) as any;
  assert.equal(past.goal.due, '2027-01-12', 'a past date falls back to the default window');
  const ok = buildGoal(input({ due: '2027-03-31' })) as any;
  assert.equal(ok.goal.due, '2027-03-31');
  assert.equal((buildGoal(input({ focusCount: MAX_FOCUS_GOALS })) as any).goal.focus, false);
  assert.equal((buildGoal(input({ habit: null })) as any).habit, undefined);
});

test('goals fill themselves from real records; manual goals are untouched', () => {
  const m = { billingMonth: 350000, focusMinWeek: 90, postsWeek: 3, habitDoneWeek: (id: string) => (id === 'h1' ? 4 : 0) };
  const gs = withAuto([
    goal({ id: 'a', source: 'billing', target: 1000000 }), goal({ id: 'b', source: 'focus_min', target: 300 }), goal({ id: 'c', source: 'posts', target: 12 }),
    goal({ id: 'd', source: 'habit_done', habitIds: ['h1'], target: 12 }), goal({ id: 'e', source: 'manual', current: 5 }), goal({ id: 'f', current: 2 }),
  ], m);
  assert.deepEqual(gs.map((g) => g.current), [350000, 90, 3, 4, 5, 2]);
  assert.equal(isAuto(gs[0]), true);
  assert.equal(isAuto(gs[4]), false);
  assert.equal(habitDoneInWeek({ '2026-12-13': { h: 'done' }, '2026-12-12': { h: 'partial' }, '2026-12-11': { h: 'done' }, '2026-12-01': { h: 'done' } }, 'h', T), 2, 'only done days in the last 7');
  assert.equal(SOURCES.length, 5);
});

test('next milestone: true, specific, encouraging; completing an action counts only for manual goals', () => {
  assert.equal(nextMilestone(goal({ target: 12, current: 4, unit: 'sessions' }))!.en, '2 sessions more to reach 50%.');
  assert.equal(nextMilestone(goal({ target: 12, current: 0, unit: '' }))!.en, '3 more to reach 25%.');
  assert.match(nextMilestone(goal({ target: 10, current: 10 }))!.en, /Target reached/);
  assert.equal(nextMilestone(goal({ target: null })), null);
  assert.equal(nextMilestone(goal({ status: 'done' })), null);
  const manual = goal({ target: 12, current: 4, step: 2, nextAction: 'x' });
  assert.deepEqual(completeAction(manual), { id: 'g1', nextAction: '', current: 6 });
  assert.equal((completeAction(goal({ target: 12, current: 11, step: 5 })) as any).current, 12, 'capped at the target');
  assert.equal('current' in completeAction(goal({ source: 'billing', target: 100 })), false, 'auto goals measure themselves');
});

test('every template is specific (number or action), has a why, obstacle and first action in both languages', () => {
  assert.ok(TEMPLATES.length >= 8);
  const obstacleKeys = OBSTACLES.map((o) => o.key);
  for (const t of TEMPLATES) {
    assert.ok(t.title.en && t.title.hi && t.why.en && t.why.hi && t.firstAction.en && t.firstAction.hi, t.key);
    assert.ok(obstacleKeys.includes(t.obstacle), `${t.key} obstacle`);
    assert.ok(t.target || t.firstAction.en, t.key);
    const r = buildGoal({ today: T, title: t.title.en, area: t.area, horizon: t.horizon, target: t.target, unit: t.unit, source: t.source, firstAction: t.firstAction.en, id: 'g', actionId: 'a', habitId: 'h', focusCount: 0, habit: t.habit ?? null });
    assert.ok(r.ok, `${t.key} builds`);
  }
  assert.ok(TEMPLATES.some((t) => t.source === 'billing' && t.target === 1000000), 'the ₹10 lakh goal feeds from billing');
  for (const o of OBSTACLES) assert.ok(o.plan.en && o.plan.hi && o.label.en && o.label.hi);
});

test('habit packs: small (max 3), each habit has a minimum version, missing-only, and an overload hint', () => {
  for (const p of HABIT_PACKS) {
    assert.ok(p.habits.length >= 2 && p.habits.length <= 3, p.key);
    for (const h of p.habits) assert.ok(h.min.length > 0 && h.name.length > 0 && h.emoji, `${p.key}/${h.name}`);
  }
  assert.deepEqual(missingFrom(HABIT_PACKS[0], ['water 8 glasses']).map((h) => h.name), ['Wake by 6:30', 'Walk 20 minutes']);
  assert.equal(missingFrom(HABIT_PACKS[0], HABIT_PACKS[0].habits.map((h) => h.name)).length, 0);
  assert.equal(habitLoadHint(5), null);
  assert.match(habitLoadHint(8)!.en, /Start with 3/);
});

test('weekly review: due when goals exist and none in 7 days; keeps newest first', () => {
  assert.equal(reviewDue({}, 0, T), false, 'no goals, nothing to review');
  assert.equal(reviewDue({}, 2, T), true);
  const c = put({}, reviewRow('2026-W50', { wins: 'Shipped 2 posts', blocked: 'Travel', next: 'Gym Monday' }, new Date(`${T}T05:00:00Z`)));
  assert.equal(reviewDue(c, 2, T), false);
  assert.equal(reviewDue(c, 2, '2026-12-21'), true, '8 days later');
  const c2 = put(c, reviewRow('2026-W51', { wins: 'a', blocked: 'b', next: 'c' }, new Date('2026-12-20T05:00:00Z')));
  assert.deepEqual(reviewsOf(c2).map((r) => r.week), ['2026-W51', '2026-W50']);
  assert.equal(reviewRow('w', { wins: 'x'.repeat(999), blocked: '', next: '' }, new Date()).wins.length, 200);
});

// ---------- Time Mentor ----------
test('screen time: set per app, group totals, not-logged is not zero, bounded', () => {
  let c: any = {};
  c = put(c, screenRow(T, 'instagram', 45));
  c = put(c, screenRow(T, 'youtube', 30));
  c = put(c, screenRow(T, 'whatsapp', 50));
  assert.equal(minutesOn(c, T, 'instagram'), 45);
  assert.equal(dayTotal(c, T), 75, 'scroll apps only');
  assert.equal(dayTotal(c, T, 'all'), 125);
  assert.equal(loggedOn(c, T), true);
  assert.equal(loggedOn(c, '2026-12-12'), false);
  assert.equal(screenRow(T, 'other', -5).minutes, 0);
  assert.equal(screenRow(T, 'other', 99999).minutes, 960);
  assert.equal(APPS.length, 5);
  assert.equal(cfgOf({}).limit, DEFAULT_LIMIT);
  assert.equal(cfgOf(put({}, cfgRow({ limit: 90, trigger: 'bed' }))).trigger, 'bed');
  assert.equal(cfgOf(put({}, cfgRow({ limit: -4 }))).limit, DEFAULT_LIMIT);
});

test('screen time week: average over logged days only; trend needs 3+ logged days in both weeks', () => {
  let c: any = {};
  for (const d of ['2026-12-07', '2026-12-09', '2026-12-11']) c = put(c, screenRow(d, 'instagram', 120));
  assert.equal(weekOf(c, 60, T).avg, 120);
  assert.equal(weekOf(c, 60, T).trend, 'unknown', 'no previous week');
  assert.equal(weekOf(c, 60, T).overDays, 3);
  for (const d of ['2026-11-30', '2026-12-01', '2026-12-02']) c = put(c, screenRow(d, 'instagram', 200));
  const w = weekOf(c, 60, T);
  assert.equal(w.prevAvg, 200);
  assert.equal(w.trend, 'down');
  assert.equal(w.days.length, 7);
  assert.equal(weekOf({}, 60, T).avg, null);
});

test('reclaim and mentor lines: honest arithmetic, no shame, praise only when true', () => {
  assert.deepEqual(reclaim(60), { weekMinutes: 420, weekHours: 7, focus25: 16, gym45: 9, posts40: 10 });
  assert.equal(reclaimLine(0), null);
  assert.equal(reclaimLine(2), null, 'tiny excess is not worth a message');
  assert.match(reclaimLine(60)!.en, /7 hours a week.*16 focus sessions.*9 workouts.*10 posts/);
  const w: any = { trend: 'down' };
  assert.match(mentorLine(40, 60, w).en, /within your 60-minute limit\. Well done\. And your week is trending down/);
  assert.match(mentorLine(100, 60, w).en, /40 over your 60-minute limit/);
  assert.match(mentorLine(null, 60, w).en, /Not logged today/);
  const all = JSON.stringify([TRIGGERS, CANNOT_COUNT_REELS, mentorLine(100, 60, w)]).toLowerCase();
  assert.doesNotMatch(all, /lazy|addict|waste of|ashamed|shame|failure/);
  assert.match(CANNOT_COUNT_REELS.en, /cannot count reels/);
  for (const t of TRIGGERS) assert.ok(t.plan.en.startsWith('If ') && t.plan.hi && t.habit.min && t.label.hi);
});
