import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CATEGORIES, DEFAULT_BRAIN, addTone, brainOf, brainRow, categoryOf, decide, deadlineSteps, responseRates, scoreOf, suggestionsFrom, type Candidate,
} from '../src/lib/brain.ts';
import { mark, mergePlan, statsOf, totals } from '../src/lib/notif-log.ts';
import { planNotifications } from '../src/lib/notification-plan.ts';
import { customOf, customRow, occasionRow, occasionsOf, timedFor } from '../src/lib/reminders.ts';
import { ASK_ACTUAL, MAX_SNOOZES, confirmManualRow, confirmNowRow, delayMin, isConfirmed, snoozeRow, timeChoices, validActual, wakeNotifs, wakeRecord, wakeResponse, wakeState, wakeWeek } from '../src/lib/wake.ts';

const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });
const ist = (s: string) => new Date(`${s}+05:30`);
const T = '2026-10-26';

test('ACCEPTANCE: target 06:30, app opened at 10:00 -> asks for the real time, never assumes 10:00', () => {
  const w = wakeRecord({}, T, '06:30');
  const now = ist(`${T}T10:00:00`);
  assert.equal(wakeState(w, now), 'awaiting');
  assert.equal(isConfirmed(w), false);
  assert.equal(w.actual, undefined);
  assert.match(ASK_ACTUAL.en, /When did you actually wake up/);
  assert.equal(wakeResponse(w), null, 'no accusation without a confirmed time');
  assert.equal(delayMin(w), null);
});

test('a 1.4.0 row (time recorded at first app OPEN, no source) is treated as unconfirmed', () => {
  const legacy = put({}, { id: `wake:${T}`, kind: 'wake', date: T, time: '10:00', sleptAt: '23:30' });
  const w = wakeRecord(legacy, T, '06:30');
  assert.equal(isConfirmed(w), false);
  assert.equal(w.actual, undefined);
  assert.equal(w.sleptAt, '23:30', 'the sleep answer is kept');
});

test("'I'm awake' records the moment of pressing; early/on-time/late are judged against the target", () => {
  const press = ist(`${T}T08:15:00`);
  const c = put({}, confirmNowRow(T, '06:30', press, 'notification'));
  const w = wakeRecord(c, T, '06:30');
  assert.equal(w.actual, '08:15');
  assert.equal(w.source, 'notification');
  assert.equal(delayMin(w), 105);
  assert.match(wakeResponse(w)!.en, /planned to wake up at 06:30, but checked in at 08:15 \(1 h 45 min later\)\. What happened today\?/);
  const early = wakeRecord(put({}, confirmNowRow(T, '06:30', ist(`${T}T06:05:00`), 'app')), T, '06:30');
  assert.match(wakeResponse(early)!.en, /before your 06:30 target/);
  const onTime = wakeRecord(put({}, confirmNowRow(T, '06:30', ist(`${T}T06:40:00`), 'app')), T, '06:30');
  assert.match(wakeResponse(onTime)!.en, /on time/);
});

test('manual time: "I woke at 06:20" entered at 10:00; cannot be in the future; wording says woke, not checked in', () => {
  const now = ist(`${T}T10:00:00`);
  assert.equal(validActual('06:20', now), true);
  assert.equal(validActual('10:01', now), false);
  assert.equal(validActual('25:00', now), false);
  assert.equal(validActual('6:20', now), false);
  const w = wakeRecord(put({}, confirmManualRow(T, '06:30', '06:20', now)), T, '06:30');
  assert.equal(w.actual, '06:20');
  assert.equal(w.source, 'manual');
  assert.match(wakeResponse(w)!.en, /on time|before/);
  const late = wakeRecord(put({}, confirmManualRow(T, '06:30', '08:00', now)), T, '06:30');
  assert.match(wakeResponse(late)!.en, /woke at 08:00/);
  assert.deepEqual(timeChoices('06:30', now).slice(0, 2), ['06:00', '06:30']);
  assert.ok(timeChoices('06:30', now).every((t) => validActual(t, now)));
});

test('snooze: limited, records no wake time, clears on confirmation', () => {
  const now = ist(`${T}T06:30:00`);
  let c: any = {};
  for (let i = 0; i < MAX_SNOOZES; i++) {
    const w = wakeRecord(c, T, '06:30');
    const r = snoozeRow(w, 10, now);
    assert.ok(r, `snooze ${i + 1} allowed`);
    c = put(c, r);
  }
  const w = wakeRecord(c, T, '06:30');
  assert.equal(w.snoozes, MAX_SNOOZES);
  assert.equal(w.actual, undefined);
  assert.equal(snoozeRow(w, 10, now), null, 'no more than the limit');
  assert.equal(wakeState(w, ist(`${T}T06:35:00`)), 'snoozed');
  assert.equal(wakeState(w, ist(`${T}T06:45:00`)), 'awaiting');
  const done = wakeRecord(put(c, confirmNowRow(T, '06:30', ist(`${T}T06:50:00`), 'app')), T, '06:30');
  assert.equal(done.snoozedUntil, undefined);
  assert.equal(snoozeRow(done, 10, now), null, 'cannot snooze after waking');
});

test('wake notifications: reminder at target + limited follow-ups; none after confirmation; snooze fires once', () => {
  const w = wakeRecord({}, T, '06:30');
  const n = wakeNotifs(w, 1, ist(`${T}T05:00:00`), true);
  assert.deepEqual(n.map((x) => [x.kind, x.atMin]), [['wake', 390], ['wake_followup', 410]]);
  assert.match(n[0].body.en, /It's 06:30\. Time to get moving/);
  assert.equal(wakeNotifs(w, 5, ist(`${T}T05:00:00`), true).length, 3, 'never more than 2 follow-ups');
  assert.equal(wakeNotifs(w, 0, ist(`${T}T05:00:00`), true).length, 1);
  const done = wakeRecord(put({}, confirmNowRow(T, '06:30', ist(`${T}T06:31:00`), 'app')), T, '06:30');
  assert.deepEqual(wakeNotifs(done, 2, ist(`${T}T06:32:00`), true), []);
  assert.equal(wakeNotifs(done, 2, ist(`${T}T06:32:00`), false).length, 3, 'future days are still planned');
  const sn = wakeRecord(put({}, snoozeRow(w, 10, ist(`${T}T06:30:00`))), T, '06:30');
  const sw = wakeNotifs(sn, 2, ist(`${T}T06:31:00`), true);
  assert.deepEqual(sw.map((x) => x.kind), ['wake_snooze']);
});

test('wake week: unconfirmed days are "not recorded", never late; trend needs three confirmed days', () => {
  let c: any = {};
  const day = (d: string, t?: string) => { if (t) c = put(c, confirmManualRow(d, '06:30', t, ist(`${d}T12:00:00`))); };
  day('2026-10-20', '06:30'); day('2026-10-21', '07:00'); day('2026-10-22', '08:15'); /* 23rd not confirmed */
  const w = wakeWeek(c, '06:30', '2026-10-23', 4);
  assert.deepEqual([w.confirmed, w.unconfirmed, w.onTime, w.late], [3, 1, 1, 2]);
  assert.equal(w.trend, 'later');
  assert.equal(wakeWeek(c, '06:30', '2026-10-21', 2).trend, 'unknown');
  assert.equal(wakeWeek({}, '06:30', '2026-10-23', 7).avgDelay, null);
});

// ---------- Notification Brain ----------
const cand = (o: Partial<Candidate> & { id: string; cat: any }): Candidate => ({ at: ist(`${T}T10:00:00`), kind: 'x', day: T, mins: 600, weekday: 1, ...o });

test('brain defaults: 20 categories, sanitised storage, personality and instructions', () => {
  assert.equal(CATEGORIES.length, 20);
  assert.equal(brainOf({}).personality, 'strict');
  const b = brainOf(put({}, { ...brainRow({ ...DEFAULT_BRAIN, personality: 'calm', instructions: "Don't allow me to make excuses." }), dailyCap: 9999 }));
  assert.equal(b.personality, 'calm');
  assert.equal(b.instructions, "Don't allow me to make excuses.");
  assert.equal(b.dailyCap, 80, 'clamped');
  assert.equal(brainOf(put({}, { id: 'cfg:brain', personality: 'evil', cats: { water: { on: 'x', max: -5, priority: 9 } } })).cats.water.max, 1);
  assert.match(addTone('Hello', 'en', 'strict', 0), /Hello (No excuses\.|Do it now\.)/);
  assert.match(addTone('नमस्ते\nHello', 'both', 'calm', 0), /^नमस्ते .+\nHello .+$/);
});

test('decide: duplicates, category off, weekday, window, collision (higher score wins), per-category cap, daily cap', () => {
  const prefs = JSON.parse(JSON.stringify(DEFAULT_BRAIN));
  prefs.cats.water = { on: false, max: 4, priority: 1 };
  prefs.cats.fitness = { on: true, max: 2, priority: 2, days: [2] };
  prefs.cats.learning = { on: true, max: 2, priority: 1, start: '18:00', end: '21:00' };
  const d = decide([
    cand({ id: 'a', cat: 'work' }), cand({ id: 'a', cat: 'work' }),
    cand({ id: 'w', cat: 'water' }),
    cand({ id: 'f', cat: 'fitness' }),
    cand({ id: 'l', cat: 'learning', mins: 600 }),
  ], prefs);
  assert.deepEqual(d.keep.map((k) => k.id), ['a']);
  assert.deepEqual(d.dropped.map((x) => `${x.id}:${x.reason}`).sort(), ['a:duplicate', 'f:day_off', 'l:outside_window', 'w:category_off']);

  // collision: a deadline (priority 3 + urgency) beats a water reminder 3 minutes apart
  const c2 = decide([cand({ id: 'water', cat: 'water', at: ist(`${T}T10:03:00`) }), cand({ id: 'dl', cat: 'pending_tasks', urgency: 38 })], DEFAULT_BRAIN);
  assert.deepEqual(c2.keep.map((k) => k.id), ['dl']);
  assert.equal(c2.dropped[0].reason, 'collision');

  // per-category cap
  const waters = [8, 9, 10, 11, 12, 13].map((h) => cand({ id: `w${h}`, cat: 'water', at: ist(`${T}T${String(h).padStart(2, '0')}:00:00`), mins: h * 60 }));
  const c3 = decide(waters, DEFAULT_BRAIN);
  assert.equal(c3.keep.length, DEFAULT_BRAIN.cats.water.max);
  assert.ok(c3.dropped.every((x) => x.reason === 'category_cap'));

  // daily cap: low priority is cut first, critical items survive
  const many = [
    ...Array.from({ length: 12 }, (_, i) => cand({ id: `l${i}`, cat: 'learning', at: ist(`${T}T${String(7 + i).padStart(2, '0')}:00:00`), mins: (7 + i) * 60 })),
    cand({ id: 'crit', cat: 'pending_tasks', at: ist(`${T}T20:00:00`), mins: 1200, urgency: 38 }),
  ];
  const p5 = { ...DEFAULT_BRAIN, dailyCap: 5, cats: { ...DEFAULT_BRAIN.cats, learning: { on: true, max: 20, priority: 1 as const } } };
  const c4 = decide(many, p5);
  assert.equal(c4.keep.length, 5);
  assert.ok(c4.keep.some((k) => k.id === 'crit'), 'critical survives the cap');
});

test('wake and custom reminders are protected: never dropped by caps, windows or collisions', () => {
  const prefs = { ...DEFAULT_BRAIN, dailyCap: 5, cats: { ...DEFAULT_BRAIN.cats, wake: { on: true, max: 1, priority: 3 as const, start: '09:00', end: '10:00' } } };
  const wakes = [0, 20, 40].map((m) => cand({ id: `wk${m}`, cat: 'wake', kind: 'wake', at: ist(`${T}T06:${String(30 + m % 30).padStart(2, '0')}:00`), mins: 390 + m }));
  const d = decide([...wakes, cand({ id: 'c', cat: 'custom', kind: 'custom' })], prefs);
  assert.equal(d.keep.length, 4);
  // ...but switching the category off is respected
  assert.equal(decide(wakes, { ...prefs, cats: { ...prefs.cats, wake: { ...prefs.cats.wake, on: false } } }).keep.length, 0);
});

test('score: importance, urgency, response history, same-category load', () => {
  const base = cand({ id: 'x', cat: 'work' });
  assert.equal(scoreOf(base, DEFAULT_BRAIN, {}, 0), 60);
  assert.equal(scoreOf({ ...base, urgency: 38 }, DEFAULT_BRAIN, {}, 0), 98);
  assert.equal(scoreOf(base, DEFAULT_BRAIN, { work: 1 }, 0), 70);
  assert.equal(scoreOf(base, DEFAULT_BRAIN, { work: 0 }, 0), 50);
  assert.equal(scoreOf(base, DEFAULT_BRAIN, {}, 3), 54);
  assert.ok(scoreOf(cand({ id: 'a', cat: 'pending_tasks' }), DEFAULT_BRAIN, {}, 0) > scoreOf(cand({ id: 'b', cat: 'water' }), DEFAULT_BRAIN, {}, 0));
});

test('deadline escalation: 5 h, 3 h, 1 h before; stops once the task is done', () => {
  const steps = deadlineSteps('GST appeal drafting', 16 * 60);
  assert.deepEqual(steps.map((s) => s.atMin), [660, 780, 900]); // 11:00, 13:00, 15:00
  assert.match(steps[0].body.en, /Have you started/);
  assert.match(steps[1].body.en, /three hours left/);
  assert.match(steps[2].body.en, /one hour remaining/i);
  const say = (l: any) => l.en;
  const mk = (done: boolean) => timedFor({ days: [T], items: [{ title: 'GST appeal drafting', date: T, done, deadline: '16:00' }], custom: [], occasions: [], say, sayTitle: say }).filter((t) => t.kind === 'deadline');
  assert.equal(mk(false).length, 3);
  assert.equal(mk(true).length, 0, 'completed: no further reminders');
});

test('reminders: custom (weekday filter), special dates (day before + day of), procrastination, meals, monthly review', () => {
  let c: any = {};
  c = put(c, customRow('1', 'Call CA friend', '17:30', [1]));
  c = put(c, occasionRow('1', 'Anniversary', '10-27'));
  assert.equal(customOf(c)[0].time, '17:30');
  assert.equal(occasionsOf(c)[0].md, '10-27');
  const say = (l: any) => l.en;
  const t = timedFor({ days: [T, '2026-10-27', '2026-11-01'], items: [{ title: 'Write reply', date: T, postponed: 3 }], custom: customOf(c), occasions: occasionsOf(c), say, sayTitle: say });
  assert.ok(t.some((x) => x.kind === 'custom' && x.day === T), '26 Oct 2026 is a Monday');
  assert.ok(!t.some((x) => x.kind === 'custom' && x.day === '2026-10-27'), 'not on Tuesday');
  assert.deepEqual(t.filter((x) => x.kind === 'occasion').map((x) => `${x.day}@${x.atMin / 60}`), [`${T}@19`, '2026-10-27@9']);
  assert.match(t.find((x) => x.kind === 'postponed')!.body, /moved 3 times/);
  assert.equal(t.filter((x) => x.kind === 'meal').length, 9);
  assert.ok(t.some((x) => x.kind === 'monthly' && x.day === '2026-11-01'));
  assert.equal(customRow('1', 'x', '07:00', [0, 1, 2, 3, 4, 5, 6]).days, null, 'every day = no filter');
});

test('every nudge template is mapped to a category', async () => {
  const { pickNudge } = await import('../src/lib/nudges.ts');
  const ids = new Set<string>();
  for (const role of ['arpan', 'priya'] as const) for (const weekday of [1, 0]) for (let h = 6; h < 23; h++) for (const m of [0, 15, 30, 45]) {
    const n = pickNudge({ role, lang: 'en', hour: h, minute: m, weekday, openToday: 1, waterGlasses: 0, waterTarget: 8, healthGoals: [] });
    if (n) ids.add(n.id);
  }
  for (const id of ids) assert.notEqual(categoryOf('nudge', id) as string, 'custom', `${id} is mapped`);
  assert.equal(categoryOf('wake_followup'), 'wake');
  assert.equal(categoryOf('deadline'), 'pending_tasks');
});

// ---------- the planner end to end ----------
const prof: any = { wake: '06:30', sleep: '22:30', intensiveStart: '09:00', intensiveEnd: '20:00', quietStart: '22:30', quietEnd: '06:00' };

test('planNotifications: stable unique ids (scheduling twice cannot duplicate), wake exempt from quiet hours, categories applied', () => {
  const now = ist(`${T}T05:00:00`);
  const wake = [{ day: T, atMin: 390, kind: 'wake', title: 'Good morning', body: 'x' }];
  const plan = planNotifications(prof, { enabled: true }, now, { wake, brain: { prefs: DEFAULT_BRAIN } });
  assert.equal(new Set(plan.map((p) => p.id)).size, plan.length, 'ids are unique');
  assert.equal(JSON.stringify(plan.map((p) => p.id)), JSON.stringify(planNotifications(prof, { enabled: true }, now, { wake, brain: { prefs: DEFAULT_BRAIN } }).map((p) => p.id)), 'same plan, same ids');
  assert.ok(plan.some((p) => p.data.kind === 'wake'));
  // wake time inside the quiet window (quiet 22:30-06:00 here, wake 05:45) is still planned
  const early = planNotifications({ ...prof, quietEnd: '07:00' }, { enabled: true }, now, { wake: [{ day: T, atMin: 345, kind: 'wake', title: 'w', body: 'b' }] });
  assert.ok(early.some((p) => p.data.kind === 'wake'), 'the person set that time themselves');
  // category off removes it; nothing scheduled in the past
  const prefs = JSON.parse(JSON.stringify(DEFAULT_BRAIN)); prefs.cats.morning_motivation.on = false; prefs.cats.work.on = false;
  const off = planNotifications(prof, { enabled: true }, now, { brain: { prefs } });
  assert.ok(!off.some((p) => p.data.kind === 'morning' || p.data.kind === 'hourly'));
  assert.ok(plan.every((p) => p.at > now));
  // permission/enabled off: nothing
  assert.deepEqual(planNotifications(prof, { enabled: false }, now, { wake }), []);
});

test('planNotifications: the phone never holds more than the safe number of alarms', () => {
  const now = ist(`${T}T05:00:00`);
  const many = Array.from({ length: 400 }, (_, i) => ({ day: T, atMin: 400 + (i % 600), kind: 'custom', title: `r${i}`, body: 'b' }));
  const plan = planNotifications(prof, { enabled: true }, now, { timed: many, brain: { prefs: { ...DEFAULT_BRAIN, dailyCap: 80 } } });
  assert.ok(plan.length <= 180);
});

test('notification log: scheduled is not delivered; statuses only rise; stats and totals; idempotent merge', () => {
  const now = ist(`${T}T12:00:00`).getTime();
  const plan = [
    { id: 'p1', cat: 'work' as const, kind: 'hourly', at: new Date(now + 3600000) },
    { id: 'p2', cat: 'water' as const, kind: 'nudge', at: new Date(now + 7200000) },
  ];
  let log = mergePlan({}, plan, now);
  assert.equal(Object.keys(log).length, 2);
  assert.deepEqual(mergePlan(log, plan, now), log, 'merging the same plan again changes nothing');
  assert.equal(log.p1.status, 'scheduled');
  assert.deepEqual(totals(log, now), { upcoming: 2, due: 0, delivered: 0, opened: 0, acted: 0 });
  // a day later: p1 was in the tray, p2 was not seen
  const later = now + 86400000;
  log = mark(log, 'p1', 'delivered', later);
  log = mark(log, 'p1', 'opened', later);
  log = mark(log, 'p1', 'delivered', later); // cannot go back down
  assert.equal(log.p1.status, 'opened');
  assert.equal(mark(log, 'nope', 'acted', later), log);
  assert.deepEqual(totals(log, later), { upcoming: 0, due: 2, delivered: 1, opened: 1, acted: 0 });
  assert.deepEqual(statsOf(log, later).work, { fired: 1, responded: 1 });
  assert.deepEqual(statsOf(log, later).water, { fired: 1, responded: 0 });
  // old history is dropped after 21 days
  assert.equal(Object.keys(mergePlan(log, [], later + 25 * 86400000)).length, 0);
});

test('self-improving: suggests (never applies) a change only with real evidence, never for wake/custom/special', () => {
  const stats: any = { water: { fired: 8, responded: 0 }, learning: { fired: 3, responded: 0 }, work: { fired: 10, responded: 6 }, wake: { fired: 9, responded: 0 }, custom: { fired: 9, responded: 0 } };
  const s = suggestionsFrom(stats, DEFAULT_BRAIN);
  assert.deepEqual(s.map((x) => x.cat), ['water']);
  assert.equal(s[0].kind, 'reduce');
  assert.deepEqual(s[0].patch, { max: 1 });
  assert.match(s[0].text.en, /Reduce them to one a day\?/);
  const once = { ...DEFAULT_BRAIN, cats: { ...DEFAULT_BRAIN.cats, water: { ...DEFAULT_BRAIN.cats.water, max: 1 } } };
  assert.equal(suggestionsFrom(stats, once)[0].kind, 'turn_off');
  assert.deepEqual(responseRates({ work: { fired: 10, responded: 6 }, water: { fired: 2, responded: 0 } }), { work: 0.6 });
});

import { PRESETS, breakFor, distractionRow, distractionWeek, focusSummary, focusedMin, mmss, needsOutcome, planningHint, remainingSec, sessionRow, sessionsOf, type Session } from '../src/lib/focus.ts';
test('focus: timestamp timer, outcome prompt after the app was closed, breaks, summary, planning hint', () => {
  const start = ist(`${T}T10:00:00`);
  const s: Session = { id: 'a', task: 'Draft', planMin: 25, kind: 'pomodoro', startedAt: start.toISOString(), interruptions: 1, date: T };
  assert.equal(remainingSec(s.startedAt, 25, start.getTime() + 10 * 60000), 900);
  assert.equal(remainingSec(s.startedAt, 25, start.getTime() + 99 * 60000), 0);
  assert.equal(mmss(905), '15:05');
  assert.equal(needsOutcome(s, start.getTime() + 5 * 60000), false);
  assert.equal(needsOutcome(s, start.getTime() + 60 * 60000), true, 'closed app: still asks "did you complete it"');
  const done = { ...s, endedAt: new Date(start.getTime() + 25 * 60000).toISOString() };
  assert.equal(needsOutcome(done, start.getTime() + 3600000), true);
  assert.equal(needsOutcome({ ...done, outcome: 'yes' as const }, start.getTime() + 3600000), false);
  assert.equal(focusedMin(done), 25);
  assert.equal(focusedMin({ ...s, endedAt: new Date(start.getTime() + 7 * 60000).toISOString() }), 7);
  assert.equal(focusedMin({ ...s, endedAt: new Date(start.getTime() + 90 * 60000).toISOString() }), 25, 'capped at the plan');
  assert.equal(breakFor('pomodoro', 1), 5);
  assert.equal(breakFor('pomodoro', 4), 15);
  assert.equal(breakFor('deep', 4), 10);
  assert.deepEqual(PRESETS.map((p) => p.min), [2, 25, 50]);
  let c: any = {};
  for (let i = 0; i < 4; i++) c = put(c, sessionRow({ ...done, id: `s${i}`, outcome: i < 3 ? 'yes' : 'no' } as Session));
  assert.equal(sessionsOf(c).length, 4);
  assert.deepEqual(focusSummary(c, T), { sessions: 4, minutes: 100, interruptions: 4, completedPct: 75, answered: 4 });
  assert.equal(planningHint(c), null);
  let d: any = {};
  for (let i = 0; i < 5; i++) d = put(d, sessionRow({ ...done, id: `l${i}`, planMin: 50, outcome: i === 0 ? 'yes' : 'no' } as Session));
  assert.match(planningHint(d)!, /25-minute sessions/);
});

test('distraction log: manual, bounded; unlogged days are not zero', () => {
  let c: any = {};
  c = put(c, distractionRow('1', 'social', 45, T));
  c = put(c, distractionRow('2', 'gaming', 30, T));
  c = put(c, distractionRow('3', 'social', 99999, '2026-10-24'));
  const w = distractionWeek(c, T);
  assert.equal(w.per[w.per.length - 1].minutes, 75);
  assert.equal(w.loggedDays, 2);
  assert.equal(w.avg, Math.round((75 + 600) / 2), 'capped at 600 min per entry');
  assert.equal(distractionWeek({}, T).avg, null);
});

test('mentor prompt: personality/instructions are tone only; never assume the wake time', async () => {
  const { buildSystemPrompt, filterContext } = await import('../supabase/functions/mentor/prompt.ts');
  const p = buildSystemPrompt({ style: 'strict', lang: 'en', mode: 'chat' });
  assert.match(p, /follow them for style only/);
  assert.match(p, /never state or assume when the person woke up/);
  assert.match(p, /Tele-MANAS 14416/);
  assert.ok(filterContext({ discipline: { wokeAt: 'not confirmed' } }, ['plans']).discipline);
});
