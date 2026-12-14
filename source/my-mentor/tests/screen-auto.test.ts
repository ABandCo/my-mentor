import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  AUTO_PACKAGES, CANNOT_COUNT_REELS, cfgOf, cfgRow, cleanHourly, dayWindow, inr, isAutoOn, mergeAutoMinutes, minutesOn, pauseStats, screenRow, timeValue, valueLine, weekMinutes, weekOf,
} from '../src/lib/screen-time.ts';

const put = (cols: any, r: any) => ({ ...cols, journal_entries: { ...(cols.journal_entries ?? {}), [r.id]: { createdAt: 'x', updatedAt: 'x', ...r } } });
const T = '2026-12-13';

test('auto minutes: fills empty days, never replaces a typed number, updates only changed auto values', () => {
  let c: any = {};
  c = put(c, screenRow(T, 'instagram', 30)); // typed by the person
  c = put(c, screenRow(T, 'youtube', 20, true)); // earlier automatic value
  const rows = mergeAutoMinutes(c, T, { instagram: 55, youtube: 25, facebook: 0, whatsapp: 12, other: 99 });
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(byId[`scr:${T}:instagram`], undefined, 'typed value kept');
  assert.equal(byId[`scr:${T}:youtube`].minutes, 25);
  assert.equal(byId[`scr:${T}:facebook`].minutes, 0, 'a measured zero is real data');
  assert.equal(byId[`scr:${T}:whatsapp`].auto, true);
  assert.equal(byId[`scr:${T}:other`], undefined, '"other" is never automatic');
  for (const r of rows) c = put(c, r);
  assert.equal(isAutoOn(c, T, 'youtube'), true);
  assert.equal(isAutoOn(c, T, 'instagram'), false);
  assert.equal(minutesOn(c, T, 'instagram'), 30);
  assert.deepEqual(mergeAutoMinutes(c, T, { youtube: 25, whatsapp: 12, facebook: 0 }), [], 'nothing changed, nothing written');
  assert.deepEqual(mergeAutoMinutes(c, T, { youtube: Number.NaN, whatsapp: -3 }), [], 'bad numbers are ignored');
  // A typed "Set" afterwards turns the row back into a manual one.
  c = put(c, screenRow(T, 'youtube', 40));
  assert.equal(isAutoOn(c, T, 'youtube'), false);
  assert.deepEqual(mergeAutoMinutes(c, T, { youtube: 60 }), []);
  assert.equal(screenRow(T, 'instagram', 10).auto, undefined, 'manual rows carry no auto flag');
  assert.deepEqual(Object.keys(AUTO_PACKAGES).sort(), ['facebook', 'instagram', 'whatsapp', 'youtube']);
});

test('day window follows the India date keys used everywhere in the app', () => {
  const w = dayWindow('2026-12-13');
  assert.equal(new Date(w.startMs).toISOString(), '2026-12-12T18:30:00.000Z');
  assert.equal(w.endMs - w.startMs, 86400000);
});

test('value of my time: rupees at the person\'s own hourly value, Indian grouping', () => {
  assert.equal(timeValue(90, 2000), 3000);
  assert.equal(timeValue(0, 2000), 0);
  assert.equal(timeValue(45, 0), 0);
  assert.equal(inr(1234567), '12,34,567');
  assert.equal(inr(999), '999');
  assert.equal(inr(1000), '1,000');
  assert.equal(cleanHourly('₹ 2,500'), 2500);
  assert.equal(cleanHourly(-4), 0);
  assert.equal(cleanHourly(9e9), 1_000_000);
  assert.equal(cfgOf({}).hourlyValue, 0);
  assert.equal(cfgOf(put({}, cfgRow({ limit: 60, hourlyValue: 1500 }))).hourlyValue, 1500);
  assert.equal(valueLine(40, 200, 0), null, 'no value set, no line');
  const l = valueLine(90, 300, 2000)!;
  assert.match(l.en, /Today 90 min of scrolling = about ₹3,000 of your time\. This week 300 min = about ₹10,000\. \(At ₹2,000 an hour\.\)/);
  assert.ok(l.hi.includes('₹10,000'));
  assert.match(valueLine(null, 0, 2000)!.en, /not logged yet/);
  let c: any = {};
  for (const d of ['2026-12-08', '2026-12-10']) c = put(c, screenRow(d, 'instagram', 50));
  assert.equal(weekMinutes(weekOf(c, 60, T)), 100);
  assert.doesNotMatch(JSON.stringify([l, CANNOT_COUNT_REELS]).toLowerCase(), /lazy|addict|waste of|shame|failure/);
});

test('pause stats count only this week\'s entries', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  const log = [
    { at: now - 8 * 86400000, pkg: 'com.instagram.android', outcome: 'opened' },
    { at: now - 3600000, pkg: 'com.instagram.android', outcome: 'went_back' },
    { at: now - 7200000, pkg: 'com.google.android.youtube', outcome: 'went_back' },
    { at: now - 60000, pkg: 'com.instagram.android', outcome: 'opened' },
  ];
  assert.deepEqual(pauseStats(log, now - 7 * 86400000), { paused: 3, wentBack: 2, opened: 1 });
  assert.deepEqual(pauseStats([], now), { paused: 0, wentBack: 0, opened: 0 });
});
