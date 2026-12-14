import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CoupleItem } from '../src/lib/couple-logic.ts';
import {
  addDays,
  answerHistory,
  appreciationWeek,
  bothAnsweredDays,
  chooserFor,
  dailyQ,
  datePlans,
  daysUntil,
  drawDate,
  homeCardState,
  isLocalRow,
  mergeItems,
  ourPoints,
  POINTS,
  questionFor,
  reviewsFor,
  reviewWeek,
  rewardState,
  ritualWeek,
  specialDates,
  storyTimeline,
  unreadNotes,
  weekStart,
  type LocalRow,
} from '../src/lib/couple-love.ts';
import { DATE_IDEAS, NOTE_TEMPLATES, QUESTIONS, UNLOCKS } from '../src/lib/couple-love-content.ts';

const A = 'aaaaaaaa-1111';
const B = 'bbbbbbbb-2222';
let n = 0;
// createdAt at noon India time on the given date
const it = (author: string, kind: CoupleItem['kind'], data: Record<string, unknown>, date = '2026-12-14', id = `i${++n}`): CoupleItem => ({
  id,
  author,
  kind,
  data,
  createdAt: `${date}T06:30:00.000Z`,
  updatedAt: `${date}T06:30:00.000Z`,
});
const ans = (who: string, date: string, answer = 'x') => it(who, 'reflection', { type: 'daily_q', date, qid: questionFor(date).id, answer }, date);

test('content: 60 questions, 40 date ideas, unique ids, all three languages filled', () => {
  assert.equal(QUESTIONS.length, 60);
  assert.equal(DATE_IDEAS.length, 40);
  for (const list of [QUESTIONS.map((q) => ({ id: q.id, t: q.q })), DATE_IDEAS, NOTE_TEMPLATES, UNLOCKS]) {
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
    for (const x of list) for (const k of ['en', 'hi', 'hl'] as const) assert.ok(x.t[k].trim().length > 3, `${x.id}.${k}`);
  }
});

test('question of the day: same on both phones for a date, changes daily, all 60 come round in 60 days', () => {
  assert.equal(questionFor('2026-12-14').id, questionFor('2026-12-14').id);
  assert.notEqual(questionFor('2026-12-14').id, questionFor('2026-12-15').id);
  const seen = new Set(Array.from({ length: 60 }, (_, k) => questionFor(addDays('2026-12-14', k)).id));
  assert.equal(seen.size, 60);
});

test('reveal: partner answer is hidden until I answer; then status is reveal', () => {
  const d = '2026-12-14';
  let items = [ans(B, d, 'their secret')];
  let q = dailyQ(items, A, d);
  assert.equal(q.status, 'answer');
  assert.equal(q.partnerAnswered, true);
  assert.equal(q.theirs, undefined);
  items = [...items, ans(A, d, 'mine')];
  q = dailyQ(items, A, d);
  assert.equal(q.status, 'reveal');
  assert.equal(q.theirs?.data.answer, 'their secret');
  assert.equal(dailyQ([ans(A, d)], A, d).status, 'waiting');
  // an empty answer does not count
  assert.equal(dailyQ([it(A, 'reflection', { type: 'daily_q', date: d, answer: '  ' })], A, d).status, 'answer');
});

test('both answered days and history are counted from records only', () => {
  const items = [ans(A, '2026-12-10'), ans(B, '2026-12-10'), ans(A, '2026-12-11'), ans(B, '2026-12-12'), ans(A, '2026-12-13'), ans(B, '2026-12-13')];
  assert.equal(bothAnsweredDays(items), 2);
  const h = answerHistory(items, A, '2026-12-14');
  assert.deepEqual(h.map((x) => x.date), ['2026-12-13', '2026-12-10']);
  // B's lone answer on the 12th is never revealed to A
  assert.ok(!h.some((x) => x.date === '2026-12-12'));
});

test('love notes: only the partner’s notes after the last seen time are unread, newest first', () => {
  const n1 = it(B, 'note', { type: 'love', text: 'old' }, '2026-12-10');
  const n2 = it(B, 'note', { type: 'love', text: 'new' }, '2026-12-14');
  const mineNote = it(A, 'note', { type: 'love', text: 'from me' }, '2026-12-14');
  const push = it(B, 'note', { type: 'push', text: 'gym?' }, '2026-12-14');
  assert.deepEqual(unreadNotes([n1, n2, mineNote, push], A).map((x) => x.data.text), ['new', 'old']);
  assert.deepEqual(unreadNotes([n1, n2], A, '2026-12-12T00:00:00.000Z').map((x) => x.data.text), ['new']);
});

test('appreciation jar counts this India week (Monday start) for each person separately', () => {
  assert.equal(weekStart('2026-12-14'), '2026-12-14'); // Monday
  assert.equal(weekStart('2026-12-20'), '2026-12-14'); // Sunday
  const items = [it(A, 'gratitude', { text: 'a' }, '2026-12-15'), it(A, 'gratitude', { text: 'b' }, '2026-12-16'), it(B, 'gratitude', { text: 'c' }, '2026-12-16'), it(B, 'gratitude', { text: 'old' }, '2026-12-13')];
  assert.deepEqual(appreciationWeek(items, A, '2026-12-17'), { mine: 2, theirs: 1 });
});

test('ritual week: either partner ticking counts for the day; today shows who ticked', () => {
  const tick = (who: string, r: string, d: string) => it(who, 'ritual', { type: 'ritual_done', ritualId: r, date: d }, d);
  const w = ritualWeek([tick(A, 'tea', '2026-12-14'), tick(B, 'tea', '2026-12-12'), tick(B, 'greet', '2026-12-14')], ['tea', 'greet'], '2026-12-14', A);
  assert.equal(w.days.length, 7);
  assert.equal(w.days[6], '2026-12-14');
  assert.deepEqual(w.grid.tea, [false, false, false, false, true, false, true]);
  assert.ok(w.todayBy.tea.mine && !w.todayBy.tea.theirs);
  assert.ok(!w.todayBy.greet.mine && w.todayBy.greet.theirs);
});

test('date jar: draw avoids planned ideas and the last one shown; plans split into upcoming and done with memories', () => {
  const plan = it(A, 'ritual', { type: 'date_plan', title: 'Terrace chai', ideaId: 'terrace', when: '2026-12-20' }, '2026-12-14', 'p1');
  const ideas = DATE_IDEAS.slice(0, 3);
  for (let k = 0; k < 20; k++) {
    const d = drawDate([plan], 'movie', () => k / 20, ideas);
    assert.equal(d.id, 'cook');
  }
  let p = datePlans([plan]);
  assert.equal(p.upcoming.length, 1);
  const done = it(B, 'ritual', { type: 'date_done', ref: 'p1', memory: 'We laughed a lot', date: '2026-12-20' }, '2026-12-20');
  p = datePlans([plan, done]);
  assert.equal(p.done.length, 1);
  assert.equal(p.done[0].doneOn, '2026-12-20');
  assert.deepEqual(p.done[0].memories, [{ author: B, text: 'We laughed a lot' }]);
  assert.equal(storyTimeline([plan, done, it(A, 'milestone', { title: 'Wedding', date: '2015-02-10' })])[0].title, 'Terrace chai');
});

test('points: honest counts, daily caps on notes/appreciation, a date counts once, rewards unlock every 100', () => {
  const d = '2026-12-14';
  const items = [
    ans(A, d), ans(B, d), // 10 + 10 + 5 both
    ...Array.from({ length: 5 }, () => it(A, 'note', { type: 'love', text: 'hi' }, d)), // capped at 3 -> 15
    it(B, 'gratitude', { text: 'thanks' }, d), // 5
    it(A, 'ritual', { type: 'ritual_done', ritualId: 'tea', date: d }, d), it(B, 'ritual', { type: 'ritual_done', ritualId: 'tea', date: d }, d), // once -> 10
    it(A, 'checkin', { type: 'sunday_review', week: '2026-12-13' }, d), // 20
    it(A, 'ritual', { type: 'date_done', ref: 'p1' }, d), it(B, 'ritual', { type: 'date_done', ref: 'p1' }, d), // once -> 30
  ];
  const p = ourPoints(items);
  assert.equal(p.parts.answers, 2 * POINTS.answer + POINTS.bothAnswered);
  assert.equal(p.parts.notes, 15);
  assert.equal(p.total, 25 + 15 + 5 + 10 + 20 + 30);
  assert.equal(ourPoints([]).total, 0);

  const r0 = rewardState(95, []);
  assert.equal(r0.earned, 0);
  assert.equal(r0.toNext, 5);
  const r = rewardState(230, [it(A, 'milestone', { type: 'reward', n: 1 })]);
  assert.equal(r.earned, 2);
  assert.deepEqual(r.list.map((x) => x.claimed), [true, false]);
  assert.equal(r.next.id, UNLOCKS[2].id);
});

test('chooser alternates between the two of you and is the same on both phones', () => {
  assert.equal(chooserFor(1, A, B), chooserFor(1, B, A));
  assert.notEqual(chooserFor(1, A, B), chooserFor(2, A, B));
  assert.equal(chooserFor(3, A, null), A);
});

test('Sunday review week: Wed-Sun go to the coming Sunday, Mon-Tue to the Sunday just gone', () => {
  assert.equal(reviewWeek('2026-12-13'), '2026-12-13'); // Sunday
  assert.equal(reviewWeek('2026-12-14'), '2026-12-13'); // Monday
  assert.equal(reviewWeek('2026-12-15'), '2026-12-13'); // Tuesday
  assert.equal(reviewWeek('2026-12-16'), '2026-12-20'); // Wednesday
  const r = reviewsFor([it(B, 'checkin', { type: 'sunday_review', week: '2026-12-13', best: 'x' })], A, '2026-12-13');
  assert.ok(!r.mine && r.theirs);
});

test('special dates: days until next occurrence, soonest first, leap day handled', () => {
  assert.equal(daysUntil('12-14', '2026-12-14'), 0);
  assert.equal(daysUntil('12-13', '2026-12-14'), 364);
  assert.equal(daysUntil('02-29', '2027-02-01'), 27);
  const s = specialDates([it(A, 'milestone', { type: 'special', title: 'Anniversary', md: '02-10' }), it(A, 'milestone', { type: 'special', title: 'Birthday', md: '12-20' })], '2026-12-14');
  assert.deepEqual(s.map((x) => x.title), ['Birthday', 'Anniversary']);
});

test('home card: shows when there is something to do or read, hides when all done and seen', () => {
  const d = '2026-12-14';
  assert.equal(homeCardState([], A, d, {}).show, true); // question to answer
  const both = [ans(A, d), ans(B, d)];
  assert.equal(homeCardState(both, A, d, {}).revealPending, true);
  assert.equal(homeCardState(both, A, d, { revealSeen: d }).show, false);
  const note = it(B, 'note', { type: 'love', text: 'miss you' }, d);
  assert.equal(homeCardState([...both, note], A, d, { revealSeen: d }).unread.length, 1);
  assert.equal(homeCardState([...both, note], A, d, { revealSeen: d, notesSeenAt: '2026-12-15T00:00:00.000Z' }).show, false);
});

test('items kept on the phone merge over server items and are recognised safely', () => {
  const row: LocalRow = { id: 'cpl:x1', cid: 'x1', ckind: 'gratitude', cdata: { text: 'offline thanks' }, mode: 'queue', createdAt: '2026-12-14T00:00:00.000Z', updatedAt: '2026-12-14T00:00:00.000Z' };
  assert.ok(isLocalRow({ ...row, kind: 'couple_local' }));
  assert.ok(!isLocalRow({ ...row, kind: 'couple_local', ckind: 'evil' }));
  const remote = [it(B, 'gratitude', { text: 'server' }, '2026-12-13', 'x0')];
  const m = mergeItems(remote, [row, { ...row, cid: 'gone', deletedAt: '2026-12-14T01:00:00.000Z' }], A);
  assert.deepEqual(m.map((x) => x.id), ['x1', 'x0']);
  assert.equal(m[0].author, A);
  assert.equal(m[0].pending, 'queue');
});

test('input helpers: quick days, day-month and full dates parse the Indian way', async () => {
  const { quickDays, parseDayMonth, parseDayMonthYear, prettyDate } = await import('../src/lib/couple-love.ts');
  assert.deepEqual(quickDays('2026-12-14').map((d) => d.date), ['2026-12-14', '2026-12-15', '2026-12-19', '2026-12-20']);
  assert.deepEqual(quickDays('2026-12-19').map((d) => d.label), ['Today', 'Tomorrow']); // Saturday: today = Sat, tomorrow = Sun
  assert.equal(parseDayMonth('14-02'), '02-14');
  assert.equal(parseDayMonth('29/2'), '02-29');
  assert.equal(parseDayMonth('31-04'), null);
  assert.equal(parseDayMonthYear('10/2/2015'), '2015-02-10');
  assert.equal(parseDayMonthYear('30-02-2015'), null);
  assert.equal(prettyDate('2026-12-20'), 'Sun 20 Dec');
});

test('ids written before signing in move to the real account and the newest unsent version wins', async () => {
  const { ownId } = await import('../src/lib/couple-love.ts');
  assert.equal(ownId('dq:me:2026-12-14', A), 'dq:aaaaaaaa:2026-12-14');
  assert.equal(ownId('rit:tea:2026-12-14:me', A), 'rit:tea:2026-12-14:aaaaaaaa');
  assert.equal(ownId('me', A), 'me'); // a random id that happens to be "me" stays
  assert.equal(ownId('dq:me:2026-12-14', 'me'), 'dq:me:2026-12-14');
  const old: LocalRow = { id: 'cpl:dq:me:2026-12-14', cid: 'dq:me:2026-12-14', ckind: 'reflection', cdata: { type: 'daily_q', date: '2026-12-14', answer: 'first' }, mode: 'local', createdAt: '2026-12-14T01:00:00.000Z', updatedAt: '2026-12-14T01:00:00.000Z' };
  const edit: LocalRow = { ...old, id: 'cpl:dq:aaaaaaaa:2026-12-14', cid: 'dq:aaaaaaaa:2026-12-14', cdata: { ...old.cdata, answer: 'edited' }, updatedAt: '2026-12-14T02:00:00.000Z' };
  const m = mergeItems([], [edit, old], A);
  assert.equal(m.length, 1);
  assert.equal(m[0].data.answer, 'edited');
});
