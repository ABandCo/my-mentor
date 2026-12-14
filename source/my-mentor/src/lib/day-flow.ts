// The shape of a day on Home: a morning line (quote + "what we're building"), a 60-second "Start my day" list,
// the evening shutdown (done, moves to tomorrow, tomorrow's One Thing) and 3 good things. Also the "why am I stuck"
// check used before a 2-minute start. Rows live in journal_entries, so no migration. Pure module.
import { type Collections, liveRows } from './collections';

export type L = { en: string; hi: string };

// Short lines in our own words, written for this app (not quotes from anyone).
export const QUOTES: L[] = [
  { en: 'Small steps every day beat big plans someday.', hi: 'रोज़ के छोटे कदम, किसी दिन की बड़ी योजना से बेहतर हैं।' },
  { en: 'Start before you feel ready. Readiness comes from starting.', hi: 'तैयार महसूस होने से पहले शुरू करो। तैयारी शुरू करने से आती है।' },
  { en: 'What you do today is the vote for who you become.', hi: 'आज जो करते हो, वही तय करता है कि तुम कौन बनोगे।' },
  { en: 'Two minutes of doing beats an hour of thinking about it.', hi: 'दो मिनट का काम, घंटे भर की सोच से बेहतर है।' },
  { en: 'Protect the first hour. It decides the rest of the day.', hi: 'पहला घंटा बचाओ। वही बाकी दिन तय करता है।' },
  { en: 'A missed day is a stumble. Two missed days start a new habit.', hi: 'एक दिन चूकना ठोकर है। दो दिन चूकना नई आदत की शुरुआत।' },
  { en: 'Time with each other is not a reward for finishing work. It is part of the work.', hi: 'एक-दूसरे के लिए समय काम का इनाम नहीं, काम का हिस्सा है।' },
  { en: 'Finish one thing fully before you start three.', hi: 'तीन शुरू करने से पहले एक को पूरा करो।' },
  { en: 'The phone can wait. The goal cannot.', hi: 'फ़ोन रुक सकता है। लक्ष्य नहीं।' },
  { en: 'Be kind to yourself and strict with your time.', hi: 'खुद के प्रति नरम, समय के प्रति सख़्त।' },
  { en: 'Done today is better than perfect next week.', hi: 'आज पूरा, अगले हफ़्ते के परफ़ेक्ट से बेहतर।' },
  { en: 'Every hour has a value. Spend it like money.', hi: 'हर घंटे की कीमत है। उसे पैसे की तरह खर्च करो।' },
  { en: 'Say one kind thing to each other today. It compounds too.', hi: 'आज एक-दूसरे से एक अच्छी बात कहो। वह भी बढ़ती है।' },
  { en: 'You do not need more time. You need fewer distractions.', hi: 'ज़्यादा समय नहीं, कम व्यवधान चाहिए।' },
];

export const dayIndex = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return Math.floor(d.getTime() / 86400000);
};
export const quoteFor = (date: string): L => QUOTES[((dayIndex(date) % QUOTES.length) + QUOTES.length) % QUOTES.length];

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

type Row = Record<string, unknown> & { id: string };
const rows = (cols: Collections) => liveRows(cols, 'journal_entries', 'createdAt') as Row[];

// ---- "What we're building" ----
export const MISSION_ID = 'mission:main';
export const DEFAULT_MISSION = 'A calm, disciplined life together: growing work, health and our relationship.';
export const missionRow = (text: string): Row => ({ id: MISSION_ID, kind: 'mission', text: text.trim().slice(0, 160) });
export function missionOf(cols: Collections): string | null {
  const r = rows(cols).find((x) => x.id === MISSION_ID && x.kind === 'mission');
  const t = typeof r?.text === 'string' ? r.text.trim() : '';
  return t ? t : null;
}

// ---- 3 good things (shared by the evening shutdown and the calm corner) ----
export const goodId = (date: string) => `good3:${date}`;
export function goodRow(date: string, items: string[]): Row {
  const clean = items.map((s) => s.trim().slice(0, 120)).filter(Boolean).slice(0, 3);
  return { id: goodId(date), kind: 'good3', date, items: clean };
}
export function goodOf(cols: Collections, date: string): string[] {
  const r = rows(cols).find((x) => x.id === goodId(date) && x.kind === 'good3');
  return Array.isArray(r?.items) ? (r!.items as unknown[]).filter((s): s is string => typeof s === 'string') : [];
}
/** Days in the last `n` (ending at `date`) with at least one good thing written. */
export function goodStreak(cols: Collections, date: string): number {
  let n = 0;
  for (let i = 0; i < 366; i++) {
    if (goodOf(cols, addDays(date, -i)).length === 0) {
      if (i === 0) continue; // today not written yet does not break the streak
      break;
    }
    n++;
  }
  return n;
}

// ---- Evening shutdown ----
export type Shutdown = { date: string; done: string; moved: string; tomorrow: string };
export const shutdownId = (date: string) => `shutdown:${date}`;
export const shutdownRow = (s: Shutdown): Row => ({
  id: shutdownId(s.date), kind: 'shutdown', date: s.date, done: s.done.trim().slice(0, 240), moved: s.moved.trim().slice(0, 240), tomorrow: s.tomorrow.trim().slice(0, 120),
});
export function shutdownOf(cols: Collections, date: string): Shutdown | null {
  const r = rows(cols).find((x) => x.id === shutdownId(date) && x.kind === 'shutdown');
  if (!r) return null;
  return { date, done: String(r.done ?? ''), moved: String(r.moved ?? ''), tomorrow: String(r.tomorrow ?? '') };
}
/** Shutdown opens at 17:00 IST (hour given in IST). */
export const shutdownOpen = (istHour: number) => istHour >= 17;

// ---- Start my day ----
export type StartInput = { moodSet: boolean; oneThingSet: boolean; habitDone: boolean; waterDone: boolean; goalTouched: boolean };
export type StartStep = { key: keyof StartInput; label: L; done: boolean };
export function startSteps(i: StartInput): StartStep[] {
  return [
    { key: 'moodSet', label: { en: 'Tap how your energy is', hi: 'अपनी ऊर्जा बताओ' }, done: i.moodSet },
    { key: 'oneThingSet', label: { en: "Set today's One Thing", hi: 'आज का एक काम तय करो' }, done: i.oneThingSet },
    { key: 'waterDone', label: { en: 'Drink one glass of water', hi: 'एक गिलास पानी पियो' }, done: i.waterDone },
    { key: 'habitDone', label: { en: 'Tick one habit', hi: 'एक आदत पूरी करो' }, done: i.habitDone },
    { key: 'goalTouched', label: { en: 'Answer "closer to my goal?"', hi: '"लक्ष्य के करीब?" का जवाब दो' }, done: i.goalTouched },
  ];
}
export const startDone = (steps: StartStep[]) => steps.filter((s) => s.done).length;

// ---- Why am I stuck? (before a 2-minute start) ----
export type StuckKey = 'boring' | 'unclear' | 'big' | 'fear' | 'tired';
export const STUCK: { key: StuckKey; label: L; fix: L; min: number }[] = [
  { key: 'boring', label: { en: 'It is boring', hi: 'बोरिंग है' }, fix: { en: 'Pair it with something you like (tea, music) and do only 2 minutes.', hi: 'किसी पसंद की चीज़ (चाय, संगीत) के साथ करो, सिर्फ़ 2 मिनट।' }, min: 2 },
  { key: 'unclear', label: { en: 'Not sure what to do first', hi: 'पहला कदम साफ़ नहीं' }, fix: { en: 'Spend 2 minutes writing the very first physical step. Only that.', hi: '2 मिनट में सबसे पहला कदम लिखो। बस इतना।' }, min: 2 },
  { key: 'big', label: { en: 'It feels too big', hi: 'बहुत बड़ा लगता है' }, fix: { en: 'Cut it down: open the file and do one line or one page.', hi: 'छोटा करो: फ़ाइल खोलो और एक लाइन या एक पेज करो।' }, min: 2 },
  { key: 'fear', label: { en: 'Afraid it will not be good', hi: 'डर है कि अच्छा नहीं होगा' }, fix: { en: 'Make a rough first draft on purpose. Nobody sees it yet.', hi: 'जानबूझकर कच्चा पहला ड्राफ़्ट बनाओ। अभी कोई नहीं देखेगा।' }, min: 5 },
  { key: 'tired', label: { en: 'Too tired', hi: 'बहुत थका हूँ' }, fix: { en: 'Do the easiest 2-minute part now, then rest without guilt.', hi: 'अभी सबसे आसान 2 मिनट का हिस्सा करो, फिर बिना अपराधबोध आराम।' }, min: 2 },
];
export const stuckRow = (id: string, date: string, key: StuckKey, task: string): Row => ({ id: `stuck:${id}`, kind: 'stuck', date, why: key, task: task.trim().slice(0, 80) });
export function stuckWeek(cols: Collections, date: string): Partial<Record<StuckKey, number>> {
  const from = addDays(date, -6);
  const out: Partial<Record<StuckKey, number>> = {};
  for (const r of rows(cols)) {
    if (r.kind !== 'stuck' || typeof r.date !== 'string' || r.date < from || r.date > date) continue;
    const k = r.why as StuckKey;
    if (STUCK.some((s) => s.key === k)) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

// ---- Calm corner: breathing pattern ----
export type Phase = { name: L; sec: number };
export const BREATH: Phase[] = [
  { name: { en: 'Breathe in', hi: 'साँस लो' }, sec: 4 },
  { name: { en: 'Hold', hi: 'रोको' }, sec: 4 },
  { name: { en: 'Breathe out', hi: 'साँस छोड़ो' }, sec: 6 },
];
export const cycleSec = BREATH.reduce((a, p) => a + p.sec, 0);
/** Which phase we are in, from elapsed seconds (timestamp-based, so it survives a sleep). */
export function phaseAt(elapsedSec: number): { index: number; left: number; cycle: number } {
  const e = Math.max(0, Math.floor(elapsedSec));
  const cycle = Math.floor(e / cycleSec);
  let t = e % cycleSec;
  for (let i = 0; i < BREATH.length; i++) {
    if (t < BREATH[i].sec) return { index: i, left: BREATH[i].sec - t, cycle };
    t -= BREATH[i].sec;
  }
  return { index: 0, left: BREATH[0].sec, cycle };
}
export const calmRow = (id: string, date: string, minutes: number, before: number | null, after: number | null): Row => ({
  id: `calm:${id}`, kind: 'calm', date, minutes: Math.max(0, Math.round(minutes)), before, after,
});
export function calmWeek(cols: Collections, date: string): { sessions: number; minutes: number } {
  const from = addDays(date, -6);
  let sessions = 0;
  let minutes = 0;
  for (const r of rows(cols)) {
    if (r.kind !== 'calm' || typeof r.date !== 'string' || r.date < from || r.date > date) continue;
    sessions++;
    minutes += Number(r.minutes) || 0;
  }
  return { sessions, minutes };
}
