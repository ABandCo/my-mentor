import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_BRAIN } from '../src/lib/brain.ts';
import { planNotifications } from '../src/lib/notification-plan.ts';
import { ANCHORS, FEWER_PATCH, STEPS, WHYS, anchorNotifs, dietActive, dietPrefs, needFor, starterOf, starterRow, used, viewOf, whyRow, whysOf, type DayActions, type StarterCfg } from '../src/lib/starter.ts';
import { actionsOn } from '../src/lib/starter-data.ts';
import { confirmNowRow } from '../src/lib/wake.ts';

const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });
const ist = (s: string) => new Date(`${s}+05:30`);
const cfg = (o: Partial<StarterCfg> = {}): StarterCfg => ({ startedOn: '2026-12-01', anchor: 'tea', time: '07:30', tiny: false, keepDiet: false, reviewed: false, stopped: false, ...o });
const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;

test('no programme: nothing shown, no diet', () => {
  const v = viewOf(null, day(1), {});
  assert.equal(v.phase, 'off');
  assert.equal(dietActive(null, v), false);
  assert.equal(starterOf({}), null);
  assert.equal(starterOf(put({}, { ...starterRow(cfg()), stopped: true }))!.stopped, true);
  assert.equal(viewOf(cfg({ stopped: true }), day(3), {}).phase, 'off');
});

test('progress is by steps done, not calendar days: a missed day repeats the step, it never falls behind', () => {
  const acts: Record<string, DayActions> = { [day(1)]: { mood: true }, [day(2)]: {}, [day(3)]: { onething: true } };
  // 1 Dec mood done, 2 Dec nothing, 3 Dec One Thing done. On the 4th the person is on step 3 (water).
  const v = viewOf(cfg(), day(4), acts);
  assert.equal(v.idx, 2);
  assert.equal(v.step.need, 'water');
  assert.equal(v.doneToday, false);
  // the same day-3 action does not skip a step: only the current step's action advances
  const wrong = viewOf(cfg(), day(3), { [day(1)]: { mood: true }, [day(2)]: { water: true } });
  assert.equal(wrong.idx, 1, 'water on day 2 does not count: step 2 needs the One Thing');
  assert.equal(wrong.step.need, 'onething');
});

test('at most one step per day, today counts when its action is recorded', () => {
  const v = viewOf(cfg(), day(1), { [day(1)]: { mood: true, onething: true, water: true } });
  assert.equal(v.idx, 0);
  assert.equal(v.doneToday, true);
  const next = viewOf(cfg(), day(2), { [day(1)]: { mood: true, onething: true, water: true } });
  assert.equal(next.idx, 1, 'only one step advanced');
});

test('opening the app is not an action; only recorded taps count as a used day', () => {
  assert.equal(used(undefined), false);
  assert.equal(used({}), false);
  assert.equal(used({ mood: false, water: false }), false);
  assert.equal(used({ wake: true }), true);
  const v = viewOf(cfg(), day(5), {});
  assert.equal(v.usedLast7, 0);
  assert.equal(v.doneToday, false);
});

test('forgiving count, comeback and the "what got in the way" prompt after a 2-day gap', () => {
  const base: Record<string, DayActions> = { [day(1)]: { mood: true }, [day(2)]: { onething: true } };
  let v = viewOf(cfg(), day(3), base);
  assert.equal(v.gap, 0);
  assert.equal(v.needsWhy, false);
  // 3rd and 4th missed; on the 5th, still nothing yet
  v = viewOf(cfg(), day(5), base);
  assert.equal(v.gap, 2);
  assert.equal(v.needsWhy, true);
  assert.equal(v.comeback, false);
  // comes back on the 5th
  v = viewOf(cfg(), day(5), { ...base, [day(5)]: { water: true } });
  assert.equal(v.comeback, true);
  assert.equal(v.needsWhy, false);
  assert.equal(v.usedLast7, 3);
  assert.equal(v.idx, 2, 'progress kept through the gap');
});

test('tiny mode: every step is just one mood tap', () => {
  assert.equal(needFor(4, true), 'mood');
  assert.equal(needFor(4, false), 'evening');
  const v = viewOf(cfg({ tiny: true }), day(3), { [day(1)]: { mood: true }, [day(2)]: { mood: true } });
  assert.equal(v.idx, 2);
  assert.equal(v.step.need, 'mood');
});

test('graduation needs step 7 done AND the person confirming the review; then the diet ends unless kept', () => {
  const acts: Record<string, DayActions> = {};
  const needs = STEPS.map((s) => s.need);
  needs.slice(0, 6).forEach((n, i) => (acts[day(1 + i)] = { [n]: true }));
  const unreviewed = viewOf(cfg(), day(7), { ...acts, [day(7)]: { review: true } });
  assert.equal(unreviewed.phase, 'active', 'not confirmed yet');
  const done = viewOf(cfg({ reviewed: true, reviewedOn: day(7) }), day(7), { ...acts, [day(7)]: { review: true } });
  assert.equal(done.phase, 'graduated');
  assert.equal(dietActive(cfg({ reviewed: true }), done), false);
  assert.equal(dietActive(cfg({ reviewed: true, keepDiet: true }), done), true);
  assert.equal(viewOf(cfg({ reviewed: true }), day(9), { ...acts, [day(7)]: { review: true } }).phase, 'graduated');
});

test('notification diet: a few high-value ones only; hourly check-ins, water, food are held back; saved prefs untouched', () => {
  const saved = JSON.parse(JSON.stringify(DEFAULT_BRAIN));
  const d = dietPrefs(saved, 0);
  assert.equal(d.dailyCap, 4);
  assert.equal(dietPrefs(saved, 4).dailyCap, 6);
  assert.equal(dietPrefs(saved, 4, true).dailyCap, 4);
  assert.equal(d.cats.water.on, false);
  assert.equal(d.cats.work.on, false);
  assert.equal(d.cats.wake.on, true);
  assert.equal(d.cats.evening_review.max, 1);
  assert.equal(saved.cats.water.on, true, 'the stored preferences are never modified');
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), JSON.parse(JSON.stringify(DEFAULT_BRAIN)));
  assert.equal(dietPrefs({ ...saved, wakeFollowUps: 2 }, 0).wakeFollowUps, 1);
  // a category the person switched off stays off
  const off = JSON.parse(JSON.stringify(DEFAULT_BRAIN)); off.cats.evening_review.on = false;
  assert.equal(dietPrefs(off, 0).cats.evening_review.on, false);
});

test('end to end: with the diet the day has at most 4 notifications and no hourly check-ins; without it there are many', () => {
  const prof: any = { wake: '06:30', sleep: '22:30', intensiveStart: '09:00', intensiveEnd: '20:00', quietStart: '22:30', quietEnd: '06:00' };
  const now = ist('2026-12-02T05:00:00');
  const nudges = { gapMin: 30, line: (h: number) => ({ title: 't', body: `h${h}`, route: '/', id: h < 12 ? 'a-m1' : h < 18 ? 'a-a1' : 'a-e3' }) };
  const wake = [{ day: '2026-12-02', atMin: 390, kind: 'wake', title: 'Good morning', body: 'x' }];
  const without = planNotifications(prof, { enabled: true, weeklyReview: false }, now, { wake, nudges, brain: { prefs: DEFAULT_BRAIN } });
  const c = cfg(); const v = viewOf(c, '2026-12-02', {});
  const anchors = anchorNotifs(c, v, ['2026-12-02'], '2026-12-02', (l) => l.en, (l) => l.en);
  const withDiet = planNotifications(prof, { enabled: true, weeklyReview: false }, now, { wake, nudges, timed: anchors, brain: { prefs: dietPrefs(DEFAULT_BRAIN, v.idx) } });
  const today = (p: any[]) => p.filter((x) => x.at < ist('2026-12-03T00:00:00'));
  assert.ok(today(without).length >= 12, `normally ${today(without).length} a day`);
  assert.ok(today(withDiet).length <= 4, `diet gives ${today(withDiet).length}`);
  assert.ok(!today(withDiet).some((x) => x.data.kind === 'hourly'));
  assert.ok(today(withDiet).some((x) => x.data.kind === 'wake'), 'wake-up kept');
  assert.ok(today(withDiet).some((x) => x.data.kind === 'anchor'), 'the routine prompt kept');
});

test('anchor prompt: one per day at the chosen routine time, names the routine and the step, stops when done or finished', () => {
  const c = cfg({ anchor: 'breakfast', time: '09:00' });
  const v = viewOf(c, day(2), { [day(1)]: { mood: true } });
  const a = anchorNotifs(c, v, [day(2), day(3), day(4)], day(2), (l) => l.en, (l) => l.en);
  assert.equal(a.length, 3);
  assert.deepEqual(a.map((x) => x.atMin), [540, 540, 540]);
  assert.match(a[0].title, /After breakfast/);
  assert.match(a[0].body, /Write today's One Thing\. Under a minute\./);
  const doneToday = viewOf(c, day(2), { [day(1)]: { mood: true }, [day(2)]: { onething: true } });
  assert.equal(anchorNotifs(c, doneToday, [day(2), day(3)], day(2), (l) => l.en, (l) => l.en).length, 1, 'not again today once done');
  const grad = viewOf(cfg({ reviewed: true }), day(9), {
    [day(1)]: { mood: true }, [day(2)]: { onething: true }, [day(3)]: { water: true }, [day(4)]: { focus: true }, [day(5)]: { evening: true }, [day(6)]: { habit: true }, [day(7)]: { review: true },
  });
  assert.equal(grad.phase, 'graduated');
  assert.equal(anchorNotifs(cfg({ reviewed: true }), grad, [day(9)], day(9), (l) => l.en, (l) => l.en).length, 0);
  assert.equal(anchorNotifs(cfg({ reviewed: true, keepDiet: true }), grad, [day(9)], day(9), (l) => l.en, (l) => l.en).length, 1);
  assert.equal(anchorNotifs(cfg({ stopped: true }), v, [day(2)], day(2), (l) => l.en, (l) => l.en).length, 0);
});

test('"what got in the way": every answer has a reply in both languages; fixes are suggestions that need a yes', () => {
  assert.equal(WHYS.length, 6);
  for (const w of WHYS) assert.ok(w.label.en && w.label.hi && w.reply.en && w.reply.hi);
  assert.equal(WHYS.find((w) => w.key === 'too_many')!.fix, 'fewer');
  assert.equal(WHYS.find((w) => w.key === 'busy')!.fix, 'tiny');
  assert.equal(WHYS.find((w) => w.key === 'guilty')!.fix, undefined);
  assert.match(WHYS.find((w) => w.key === 'guilty')!.reply.en, /one missed day does not undo a habit/i);
  assert.deepEqual(FEWER_PATCH, { dailyCap: 3, wakeFollowUps: 0 });
  let c: any = put({}, whyRow('2026-12-05', 'forgot'));
  c = put(c, whyRow('2026-12-03', 'busy'));
  assert.deepEqual(whysOf(c).map((w) => w.why), ['busy', 'forgot']);
  // no guilt-tripping language anywhere in the programme text
  const all = JSON.stringify([STEPS, WHYS, ANCHORS]).toLowerCase();
  assert.doesNotMatch(all, /lazy|failed|failure|disappoint|ashamed|shame/);
});

test('actions come from recorded data only (mood, One Thing, water, habit, focus, evening, wake) and never from opening', () => {
  const st: any = { collections: {}, mood: {}, oneThing: {}, habitLogs: {}, profile: { wake: '06:30' } };
  assert.deepEqual(Object.values(actionsOn(st, '2026-12-02')).filter(Boolean), []);
  let cols: any = {};
  cols = put(cols, { id: 'water:2026-12-02', kind: 'water', date: '2026-12-02', glasses: 1 });
  cols = put(cols, { id: 'eve:2026-12-02', kind: 'evening', date: '2026-12-02', detoxFree: true, shipped: '', fix: '' });
  cols = put(cols, confirmNowRow('2026-12-02', '06:30', ist('2026-12-02T06:40:00'), 'app'));
  const a = actionsOn({ ...st, collections: cols, mood: { '2026-12-02': 4 }, oneThing: { '2026-12-02': { text: 'x', done: false } }, habitLogs: { '2026-12-02': { h1: 'partial' } } }, '2026-12-02');
  assert.deepEqual([a.mood, a.onething, a.water, a.habit, a.evening, a.wake, a.focus], [true, true, true, true, true, true, false]);
});
