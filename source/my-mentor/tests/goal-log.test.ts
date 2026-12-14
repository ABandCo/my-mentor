import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CLOSER, GOAL_SCIENCE, NOT_WHY, addDays, chainOf, cheer, closerOn, countIn, daysEnding, goalLogRow, goalWeek, isShrunk, leadLine, leadScore, logsOf, missedTwice,
  mondayOf, movedThisWeek, nudgeFor, premortemPlan, shrinkPatch, twoMinute, weekSoFar,
} from '../src/lib/goal-log.ts';
import {
  buildGoal, completeAction, detailsPatch, goalTodayList, logForActionDone, reviewRow, reviewsOf, todayGoals, type StudioGoal,
} from '../src/lib/goal-studio.ts';

// Thursday 17 Dec 2026. Its week starts Monday 14 Dec.
const T = '2026-12-17';
const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });
const log = (cols: any, goalId: string, date: string, closer: any, extra?: any) => put(cols, goalLogRow(goalId, date, closer, extra));
const goalRow = (o: Partial<StudioGoal> = {}) => ({ id: 'g1', createdAt: '2026-12-01T00:00:00Z', updatedAt: '', title: 'Bill 10L', area: 'practice', horizon: 'month', status: 'active', target: 100, current: 25, focus: true, ...o });
const withGoals = (cols: any, ...gs: any[]) => ({ ...cols, goals: Object.fromEntries(gs.map((g) => [g.id, g])) });

test('dates: week starts Monday; windows end today', () => {
  assert.equal(mondayOf(T), '2026-12-14');
  assert.equal(mondayOf('2026-12-14'), '2026-12-14');
  assert.equal(mondayOf('2026-12-20'), '2026-12-14', 'Sunday belongs to the week that began on Monday');
  assert.deepEqual(weekSoFar(T), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  assert.deepEqual(daysEnding(T, 3), ['2026-12-15', '2026-12-16', '2026-12-17']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('log row: stable id per goal and day, why only for "Not today", note only when given', () => {
  const r = goalLogRow('g1', T, 'no', { why: 'avoided', note: '  Travelled  ' });
  assert.deepEqual(r, { id: `glog:g1:${T}`, kind: 'goal_log', goalId: 'g1', date: T, closer: 'no', why: 'avoided', note: 'Travelled' });
  assert.equal(goalLogRow('g1', T, 'yes', { why: 'avoided' }).why, null, 'a reason is cleared when the day becomes a step');
  assert.equal('note' in goalLogRow('g1', T, 'yes'), false, 're-tapping keeps the earlier note');
  assert.equal(goalLogRow('g1', T, 'no', { why: 'bogus' as any }).why, null);
  assert.equal(String(goalLogRow('g1', T, 'yes', { note: 'x'.repeat(500) }).note).length, 140);
  let c: any = log({}, 'g1', T, 'no', { why: 'time' });
  c = log(c, 'g1', T, 'yes');
  assert.equal(closerOn(c, 'g1', T), 'yes', 'saving again replaces the day');
  assert.equal(closerOn(c, 'g2', T), null);
  c = put(c, { id: 'junk', kind: 'goal_log', goalId: 'g1', date: '2026-12-10', closer: 'maybe' });
  c = put(c, { id: 'gone', kind: 'goal_log', goalId: 'g1', date: '2026-12-11', closer: 'yes', deletedAt: 'x' });
  assert.deepEqual(Object.keys(logsOf(c, 'g1')), [T], 'bad and deleted rows are ignored');
  assert.equal(CLOSER.length, 3);
  assert.equal(NOT_WHY.length, 5);
});

test('chain: 28 days, oldest first, unrecorded days are null (grey), never "no"', () => {
  let c: any = log({}, 'g1', T, 'yes');
  c = log(c, 'g1', '2026-12-15', 'small');
  c = log(c, 'g1', '2026-12-16', 'no');
  c = log(c, 'g1', '2026-11-01', 'yes'); // outside the window
  const ch = chainOf(c, 'g1', T);
  assert.equal(ch.length, 28);
  assert.equal(ch[0].date, '2026-11-20');
  assert.equal(ch[27].date, T);
  assert.deepEqual(ch.slice(-4).map((d) => d.closer), [null, 'small', 'no', 'yes']);
  assert.equal(ch.filter((d) => d.closer === null).length, 25);
  assert.equal(movedThisWeek(c, 'g1', T), 2, 'yes + small, Monday to today');
  assert.deepEqual(countIn(c, 'g1', weekSoFar(T)), { yes: 1, small: 1, no: 1, unrecorded: 1 });
  assert.equal(movedThisWeek(log({}, 'g1', '2026-12-13', 'yes'), 'g1', T), 0, 'last Sunday is not this week');
});

test('never miss twice: only the last two RECORDED days count; a step breaks it; old logs do not', () => {
  let c: any = log({}, 'g1', '2026-12-15', 'no', { why: 'time' });
  c = log(c, 'g1', '2026-12-16', 'no', { why: 'avoided' });
  assert.equal(missedTwice(c, 'g1', T), true);
  assert.match(nudgeFor(c, 'g1', T)!.en, /Never miss twice: Starting is the hard part/, 'tailored to the latest reason');
  assert.ok(nudgeFor(c, 'g1', T)!.hi);
  const gap = log(log({}, 'g1', '2026-12-10', 'no'), 'g1', '2026-12-16', 'no');
  assert.equal(missedTwice(gap, 'g1', T), true, 'unrecorded days in between are skipped, not counted');
  assert.equal(missedTwice(log(c, 'g1', T, 'small'), 'g1', T), false, 'a small step today ends the nudge');
  assert.equal(missedTwice(log({}, 'g1', '2026-12-16', 'no'), 'g1', T), false, 'one miss is fine');
  assert.equal(missedTwice(log(log({}, 'g1', '2026-11-20', 'no'), 'g1', '2026-11-21', 'no'), 'g1', T), false, 'older than 14 days');
  assert.equal(nudgeFor({}, 'g1', T), undefined);
  const words = JSON.stringify([nudgeFor(c, 'g1', T), cheer('no', 0), cheer('yes', 1), cheer('small', 3)]).toLowerCase();
  assert.doesNotMatch(words, /lazy|fail|shame|should have|disappoint/);
  assert.equal(cheer('yes', 1).en, 'That counts. 1 day closer this week.');
  assert.equal(cheer('small', 3).en, 'Small steps add up. 3 days closer this week.');
});

test('2-minute version: shrinks on tap, keeps the full step, and brings it back when done', () => {
  const g = goalRow({ nextAction: 'Draft the GSTAT article' }) as StudioGoal;
  assert.equal(twoMinute(g), 'Just 2 minutes: start "Draft the GSTAT article"');
  assert.match(twoMinute({ ...g, nextAction: '' }), /write the next step for "Bill 10L"/);
  assert.match(twoMinute(g, 'hi'), /^बस 2 मिनट: /);
  const p = shrinkPatch(g);
  assert.deepEqual(p, { id: 'g1', nextAction: 'Just 2 minutes: start "Draft the GSTAT article"', fullAction: 'Draft the GSTAT article' });
  const shrunk = { ...g, ...p } as StudioGoal;
  assert.equal(isShrunk(shrunk), true);
  assert.equal(isShrunk(g), false);
  assert.deepEqual(completeAction(shrunk), { id: 'g1', nextAction: 'Draft the GSTAT article', fullAction: null }, 'tiny step done: the full step comes back, no progress counted');
  assert.equal(shrinkPatch(shrunk).fullAction, 'Draft the GSTAT article', 'shrinking twice keeps the original');
});

test('doing the next action logs a step today, never downgrades a "yes"', () => {
  const g = goalRow({ nextAction: 'Call 2 clients' }) as StudioGoal;
  assert.equal(logForActionDone({}, g, T)!.closer, 'yes');
  assert.equal(logForActionDone({}, { ...g, fullAction: 'Call 2 clients' } as StudioGoal, T)!.closer, 'small');
  assert.equal(logForActionDone(log({}, 'g1', T, 'yes'), { ...g, fullAction: 'x' } as StudioGoal, T), null);
  assert.equal(logForActionDone(log({}, 'g1', T, 'no'), g, T)!.closer, 'yes', 'a recorded step replaces "not today"');
  assert.equal('note' in logForActionDone(log({}, 'g1', T, 'small', { note: 'keep' }), g, T)!, false, 'note is kept by the merge');
});

test('lead measure: yes-steps this week vs target; Monday is never behind; won when reached', () => {
  const g = { id: 'g1', leadAction: 'networking calls', leadPerWeek: 3 };
  assert.equal(leadScore({}, { id: 'g1' }, T), null);
  assert.equal(leadScore({}, { id: 'g1', leadPerWeek: 0 }, T), null);
  assert.equal(leadScore({}, g, '2026-12-14')!.status, 'on_pace', 'Monday with zero');
  const s0 = leadScore({}, g, T)!; // Thursday: 3 full days gone -> expect floor(9/7)=1
  assert.deepEqual(s0, { action: 'networking calls', done: 0, target: 3, left: 3, daysLeft: 3, status: 'behind' });
  let c: any = log({}, 'g1', '2026-12-15', 'yes');
  c = log(c, 'g1', '2026-12-16', 'small'); // small steps are not lead steps
  assert.equal(leadScore(c, g, T)!.status, 'on_pace');
  assert.equal(leadScore(c, g, T)!.done, 1);
  c = log(log(c, 'g1', T, 'yes'), 'g1', '2026-12-14', 'yes');
  assert.equal(leadScore(c, g, T)!.status, 'won');
  assert.match(leadLine(leadScore(c, g, T)!).en, /won this week: 3\/3 \(networking calls\)/);
  assert.match(leadLine(s0).en, /^Behind this week: 0\/3 \(networking calls\)\. 3 more in 4 days including today\.$/);
  assert.match(leadLine(leadScore({}, g, '2026-12-20')!).en, /3 more today/, 'Sunday');
  assert.ok(leadLine(s0).hi);
});

test('weekly summary per goal: counts, notes and reasons over the given days', () => {
  let c: any = log({}, 'g1', '2026-12-15', 'yes', { note: 'Raised 2 invoices' });
  c = log(c, 'g1', '2026-12-16', 'no', { why: 'time' });
  c = log(c, 'g1', T, 'small', { note: 'Called CFO' });
  const w = goalWeek(c, 'g1', daysEnding(T, 7));
  assert.deepEqual(w, { goalId: 'g1', yes: 1, small: 1, no: 1, unrecorded: 4, notes: ['Raised 2 invoices', 'Called CFO'], whys: ['time'] });
});

test('weekly review rows: old shape still works, per-goal part is added and capped', () => {
  const old = reviewRow('2026-12-14', { wins: 'a', blocked: 'b', next: 'c' }, new Date(`${T}T05:00:00Z`));
  assert.equal('goals' in old, false);
  const g = { goalId: 'g1', title: 'Bill', yes: 3, small: 1, no: 1, lead: { done: 3, target: 3 }, next: ' Raise the big invoice ' };
  const row = reviewRow('2026-12-21', { wins: '', blocked: '', next: '' }, new Date('2026-12-21T05:00:00Z'), [g, g, g, g]);
  assert.equal((row.goals as any[]).length, 3);
  assert.equal((row.goals as any[])[0].next, 'Raise the big invoice');
  const c = put(put({}, old), row);
  const rs = reviewsOf(c);
  assert.equal(rs[0].goals!.length, 3);
  assert.equal(rs[1].goals, undefined);
});

test('wizard: identity, pre-mortem and lead measure are stored; pre-mortem becomes an if-then', () => {
  const r = buildGoal({ today: T, title: 'Meet 8 people this month', area: 'practice', horizon: 'month', target: 8, firstAction: 'Message one CFO', id: 'g', actionId: 'a', habitId: 'h', focusCount: 0, identity: ' builds real relationships ', premortem: 'Client work eats every evening', leadAction: 'networking calls', leadPerWeek: 2.4 });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.goal.identity, 'builds real relationships');
  assert.equal(r.goal.premortem, 'Client work eats every evening');
  assert.equal(r.goal.leadPerWeek, 2);
  const none = buildGoal({ today: T, title: 'Meet 8 people', area: 'practice', horizon: 'month', target: 8, id: 'g', actionId: 'a', habitId: 'h', focusCount: 0 }) as any;
  assert.equal(none.goal.leadPerWeek, null);
  assert.equal(premortemPlan('Client work eats every evening.', 'do the first 10 minutes before opening messages'), 'If "Client work eats every evening" starts to happen, then I will do the first 10 minutes before opening messages.');
  assert.equal(premortemPlan('  ', 'x'), '');
  assert.match(premortemPlan('काम', 'y', 'hi'), /^अगर "काम"/);
  assert.deepEqual(detailsPatch('g', { why: ' Family ', identity: 'shows up', leadAction: 'calls', leadPerWeek: '0' }), { id: 'g', why: 'Family', identity: 'shows up', leadAction: 'calls', leadPerWeek: null });
  assert.equal(detailsPatch('g', { leadPerWeek: '500' }).leadPerWeek, 50);
});

test('goalTodayList: focus goals for Home and the widget, with today, week count, nudge and %', () => {
  const cols0 = withGoals({},
    goalRow({ id: 'a', title: 'Bill 10L', target: 100, current: 25, nextAction: 'Raise invoice', leadPerWeek: 3 }),
    goalRow({ id: 'b', title: 'Ship product', target: null, area: 'health', createdAt: '2026-12-02T00:00:00Z' }),
    goalRow({ id: 'c', title: 'Not focus', focus: false }),
    goalRow({ id: 'd', title: 'Paused', status: 'paused' }),
  );
  let c: any = log(cols0, 'a', T, 'yes');
  c = log(c, 'a', '2026-12-15', 'small');
  c = log(log(c, 'b', '2026-12-15', 'no'), 'b', '2026-12-16', 'no');
  const list = goalTodayList(c, T);
  assert.deepEqual(list.map((x) => x.id), ['a', 'b']);
  assert.equal(list[0].pct, 25);
  assert.equal(list[0].closer, 'yes');
  assert.equal(list[0].movedThisWeek, 2);
  assert.equal(list[0].nextAction, 'Raise invoice');
  assert.equal(list[0].emoji, '💼');
  assert.equal(list[0].lead!.done, 1);
  assert.equal(list[0].nudge, undefined);
  assert.equal(list[1].pct, null, 'no number, no fake percentage');
  assert.equal(list[1].closer, null);
  assert.match(list[1].nudge!.en, /Never miss twice/);
  // auto-filled measures are applied when given
  const m = { billingMonth: 0, focusMinWeek: 0, postsWeek: 0, habitDoneWeek: () => 0 };
  const auto = withGoals({}, goalRow({ id: 'x', source: 'posts', target: 10, current: 0 }));
  assert.equal(goalTodayList(auto, T, { ...m, postsWeek: 4 })[0].pct, 40);
  // no focus flag: falls back to active top-level goals, max 3
  const nf = withGoals({}, ...['p', 'q', 'r', 's'].map((id, i) => goalRow({ id, focus: false, createdAt: `2026-12-0${i + 1}T00:00:00Z` })), goalRow({ id: 'kid', focus: false, parentId: 'p' }));
  assert.deepEqual(todayGoals(nf).map((g) => g.id), ['p', 'q', 'r']);
  assert.deepEqual(goalTodayList({}, T), []);
});

test('goal science: six principles, each with a book and both languages', () => {
  assert.equal(GOAL_SCIENCE.length, 6);
  for (const g of GOAL_SCIENCE) assert.ok(g.book && g.line.en && g.line.hi && g.line.en.length < 110, g.book);
});
