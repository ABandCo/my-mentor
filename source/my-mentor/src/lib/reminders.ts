// Exact-time reminders the person sets up themselves, plus the small fixed ones: custom reminders, special dates,
// meal discipline, the monthly review, deadline escalation and the "moved again" procrastination check.
// Pure module. Custom reminders and special dates are rows in journal_entries (`rem:<id>`, `occ:<id>`).
import { deadlineSteps } from './brain';
import { type Collections, liveRows } from './collections';
import type { L } from './wisdom';

export type CustomReminder = { id: string; text: string; time: string; days?: number[] };
export type Occasion = { id: string; name: string; md: string }; // md = MM-DD, repeats every year

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const validTime = (t: string) => HHMM.test(t);
export const validMd = (t: string) => MD.test(t);
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export const customOf = (cols: Collections): CustomReminder[] =>
  liveRows(cols, 'journal_entries', 'createdAt')
    .filter((r) => r.kind === 'reminder' && typeof r.text === 'string' && typeof r.time === 'string' && HHMM.test(r.time as string))
    .map((r) => ({ id: r.id, text: String(r.text), time: String(r.time), days: Array.isArray(r.days) && r.days.length ? (r.days as number[]) : undefined }));
export const customRow = (id: string, text: string, time: string, days?: number[]) => ({ id: `rem:${id}`, kind: 'reminder', text: text.trim().slice(0, 100), time, days: days && days.length && days.length < 7 ? days : null });

export const occasionsOf = (cols: Collections): Occasion[] =>
  liveRows(cols, 'journal_entries', 'createdAt')
    .filter((r) => r.kind === 'occasion' && typeof r.name === 'string' && typeof r.md === 'string' && MD.test(r.md as string))
    .map((r) => ({ id: r.id, name: String(r.name), md: String(r.md) }));
export const occasionRow = (id: string, name: string, md: string) => ({ id: `occ:${id}`, kind: 'occasion', name: name.trim().slice(0, 60), md });

export const MEALS: { atMin: number; title: L; body: L }[] = [
  { atMin: 8 * 60 + 30, title: { en: 'Breakfast', hi: 'नाश्ता' }, body: { en: 'Breakfast with some protein. Do not skip it.', hi: 'प्रोटीन वाला नाश्ता करो। छोड़ो मत।' } },
  { atMin: 13 * 60 + 30, title: { en: 'Lunch', hi: 'दोपहर का खाना' }, body: { en: 'Lunch on time, away from the screen for 15 minutes.', hi: 'समय पर खाना, 15 मिनट स्क्रीन से दूर।' } },
  { atMin: 20 * 60, title: { en: 'Dinner', hi: 'रात का खाना' }, body: { en: 'Light dinner now helps you sleep and wake on time.', hi: 'अभी हल्का खाना, ताकि नींद और सुबह दोनों समय पर हों।' } },
];

export type Timed = { day: string; atMin: number; kind: string; title: string; body: string; route?: string; urgency?: number };
type Item = { title: string; date: string; done?: boolean; deadline?: string; postponed?: number };

/** Everything exact-time for the given days. `say` renders a bilingual line in the person's language. */
export function timedFor(p: { days: string[]; items: Item[]; custom: CustomReminder[]; occasions: Occasion[]; say: (l: L) => string; sayTitle: (l: L) => string }): Timed[] {
  const out: Timed[] = [];
  const weekday = (d: string) => new Date(`${d}T12:00:00+05:30`).getUTCDay();
  for (const day of p.days) {
    for (const m of MEALS) out.push({ day, atMin: m.atMin, kind: 'meal', title: p.sayTitle(m.title), body: p.say(m.body), route: '/habits' });
    if (day.slice(8) === '01') out.push({ day, atMin: 10 * 60, kind: 'monthly', title: p.sayTitle({ en: 'Monthly review', hi: 'मासिक समीक्षा' }), body: p.say({ en: 'New month. Ten minutes: review last month in Reports and set this month’s goals.', hi: 'नया महीना। दस मिनट: Reports में पिछला महीना देखो और इस महीने के लक्ष्य तय करो।' }), route: '/reports' });
    for (const r of p.custom) if (!r.days || r.days.includes(weekday(day))) out.push({ day, atMin: toMin(r.time), kind: 'custom', title: r.text.slice(0, 60), body: p.say({ en: 'Your reminder.', hi: 'आपका रिमाइंडर।' }), urgency: 20 });
    for (const o of p.occasions) {
      if (o.md === day.slice(5)) out.push({ day, atMin: 9 * 60, kind: 'occasion', title: `🎉 ${o.name}`, body: p.say({ en: 'It is today. Make it special.', hi: 'आज है। इसे ख़ास बनाओ।' }), route: '/couple', urgency: 25 });
      // the evening before (`day` is the day before the occasion)
      if (o.md === nextMd(day)) out.push({ day, atMin: 19 * 60, kind: 'occasion', title: `🎉 ${o.name}`, body: p.say({ en: 'It is tomorrow. Plan something small tonight.', hi: 'कल है। आज रात कुछ छोटा-सा प्लान कर लो।' }), route: '/couple', urgency: 15 });
    }
    for (const it of p.items) {
      if (it.done || it.date !== day) continue;
      if (it.deadline && HHMM.test(it.deadline))
        for (const s of deadlineSteps(it.title, toMin(it.deadline))) if (s.atMin >= 0) out.push({ day, atMin: s.atMin, kind: 'deadline', title: p.sayTitle(s.title), body: p.say(s.body), route: '/planner', urgency: s.urgency });
      if ((it.postponed ?? 0) >= 2)
        out.push({ day, atMin: 10 * 60 + 30, kind: 'postponed', title: p.sayTitle({ en: 'Moved again', hi: 'फिर आगे बढ़ाया' }), body: p.say({ en: `"${it.title.slice(0, 40)}" has been moved ${it.postponed} times. Is it difficult, long, or being avoided? Open it and take the first 10-minute step.`, hi: `"${it.title.slice(0, 40)}" ${it.postponed} बार आगे बढ़ाया गया है। यह कठिन है, लंबा है, या टल रहा है? खोलो और पहला 10 मिनट का कदम लो।` }), route: '/planner', urgency: 18 });
    }
  }
  return out;
}
const nextMd = (day: string) => new Date(new Date(`${day}T12:00:00+05:30`).getTime() + 86400000 + 330 * 60000).toISOString().slice(5, 10);
