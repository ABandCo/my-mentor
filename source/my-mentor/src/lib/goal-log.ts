// Goal log: the daily "Did I move closer today?" record per goal, and what we can honestly say from it.
// Science behind it (in our own words):
// - Progress Principle (Amabile & Kramer): noticing small daily progress is the strongest everyday motivator, so we ask once a day.
// - Seinfeld chain / habit tracking: a visible chain of days makes the next step easier. Unrecorded days are grey, never "failed".
// - Atomic Habits (James Clear): "never miss twice". After two "not today"s the next step shrinks to a 2-minute version.
// - 4 Disciplines of Execution (McChesney, Covey, Huling): a weekly lead measure (the action that drives the result) on a simple scoreboard.
// Pure module: no React, no storage. Rows live in journal_entries (kind 'goal_log'), so no migration is needed.
import { type Collections, type Row } from './collections';
import type { L } from './wisdom';

export type Closer = 'yes' | 'small' | 'no';
export type NotWhy = 'time' | 'unclear' | 'avoided' | 'energy' | 'other';
export type GoalLog = { goalId: string; date: string; closer: Closer; note?: string; why?: NotWhy };

export const CLOSER: { key: Closer; label: L; short: L }[] = [
  { key: 'yes', label: { en: 'Yes, a real step', hi: 'हाँ, असली कदम' }, short: { en: 'Real step', hi: 'असली कदम' } },
  { key: 'small', label: { en: 'A small step', hi: 'छोटा कदम' }, short: { en: 'Small step', hi: 'छोटा कदम' } },
  { key: 'no', label: { en: 'Not today', hi: 'आज नहीं' }, short: { en: 'Not today', hi: 'आज नहीं' } },
];
export const NOT_WHY: { key: NotWhy; label: L }[] = [
  { key: 'time', label: { en: 'No time', hi: 'समय नहीं' } },
  { key: 'unclear', label: { en: 'Next step unclear', hi: 'अगला कदम साफ़ नहीं' } },
  { key: 'avoided', label: { en: 'I avoided it', hi: 'मैंने टाला' } },
  { key: 'energy', label: { en: 'Low energy', hi: 'ऊर्जा कम' } },
  { key: 'other', label: { en: 'Other', hi: 'कुछ और' } },
];
const CLOSERS = new Set<string>(['yes', 'small', 'no']);
const WHYS = new Set<string>(NOT_WHY.map((w) => w.key));

// ---------- dates (IST calendar days as YYYY-MM-DD) ----------
const noon = (d: string) => new Date(`${d}T12:00:00Z`).getTime();
export const addDays = (d: string, n: number) => new Date(noon(d) + n * 86400000).toISOString().slice(0, 10);
/** The n days ending with `today`, oldest first. */
export const daysEnding = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
/** Monday of the week that contains `d`. */
export const mondayOf = (d: string) => addDays(d, -((new Date(noon(d)).getUTCDay() + 6) % 7));
/** Monday..today of the current week. */
export const weekSoFar = (today: string) => {
  const mon = mondayOf(today);
  const n = Math.round((noon(today) - noon(mon)) / 86400000) + 1;
  return Array.from({ length: n }, (_, i) => addDays(mon, i));
};

// ---------- rows ----------
export const logId = (goalId: string, date: string) => `glog:${goalId}:${date}`;
/**
 * Builds the journal row for one goal on one day. Saving again replaces that day (same id).
 * A reason ("why not") is kept only for "Not today"; it is cleared otherwise. The note is only changed when one is passed.
 */
export function goalLogRow(goalId: string, date: string, closer: Closer, extra?: { note?: string; why?: NotWhy | null }) {
  const row: Record<string, unknown> & { id: string } = { id: logId(goalId, date), kind: 'goal_log', goalId, date, closer, why: closer === 'no' && extra?.why && WHYS.has(extra.why) ? extra.why : null };
  if (extra && 'note' in extra) row.note = (extra.note ?? '').trim().slice(0, 140);
  return row;
}

/** All goal logs of one goal, keyed by date. Bad rows are ignored. */
export function logsOf(cols: Collections, goalId: string): Record<string, GoalLog> {
  const out: Record<string, GoalLog> = {};
  for (const r of Object.values(cols.journal_entries ?? {}) as Row[]) {
    if (r.deletedAt || r.kind !== 'goal_log' || r.goalId !== goalId || typeof r.date !== 'string' || !CLOSERS.has(String(r.closer))) continue;
    out[r.date] = { goalId, date: r.date, closer: r.closer as Closer, note: r.note ? String(r.note) : undefined, why: r.why && WHYS.has(String(r.why)) ? (r.why as NotWhy) : undefined };
  }
  return out;
}
export const logOn = (cols: Collections, goalId: string, date: string): GoalLog | null => logsOf(cols, goalId)[date] ?? null;
export const closerOn = (cols: Collections, goalId: string, date: string): Closer | null => logOn(cols, goalId, date)?.closer ?? null;

// ---------- momentum ----------
/** The 4-week chain, oldest first. `closer: null` means "not recorded" (shown grey, never as a miss). */
export const chainOf = (cols: Collections, goalId: string, today: string, days = 28) => {
  const logs = logsOf(cols, goalId);
  return daysEnding(today, days).map((date) => ({ date, closer: logs[date]?.closer ?? null }));
};

export type Counts = { yes: number; small: number; no: number; unrecorded: number };
export function countIn(cols: Collections, goalId: string, dates: string[]): Counts {
  const logs = logsOf(cols, goalId);
  const c: Counts = { yes: 0, small: 0, no: 0, unrecorded: 0 };
  for (const d of dates) {
    const l = logs[d];
    if (l) c[l.closer] += 1;
    else c.unrecorded += 1;
  }
  return c;
}
/** Days this week (Monday to today) on which the person recorded a real or small step. */
export const movedThisWeek = (cols: Collections, goalId: string, today: string) => {
  const c = countIn(cols, goalId, weekSoFar(today));
  return c.yes + c.small;
};

/**
 * "Never miss twice": true when the last two RECORDED days (within the last 14 days) were both "Not today".
 * Unrecorded days are skipped, not counted as misses.
 */
export function missedTwice(cols: Collections, goalId: string, today: string): boolean {
  const logs = logsOf(cols, goalId);
  const recent = daysEnding(today, 14).filter((d) => logs[d]).reverse();
  return recent.length >= 2 && logs[recent[0]].closer === 'no' && logs[recent[1]].closer === 'no';
}
/** The most recent "why not" reason, to tailor the nudge. */
export function lastWhy(cols: Collections, goalId: string, today: string): NotWhy | undefined {
  const logs = logsOf(cols, goalId);
  const d = daysEnding(today, 14).reverse().find((x) => logs[x]?.closer === 'no' && logs[x].why);
  return d ? logs[d].why : undefined;
}

const WHY_TIP: Record<NotWhy | 'none', L> = {
  time: { en: 'Two minutes fits into any day.', hi: 'दो मिनट हर दिन में निकल आते हैं।' },
  unclear: { en: 'Make the next step so small it is obvious.', hi: 'अगला कदम इतना छोटा करो कि साफ़ दिखे।' },
  avoided: { en: 'Starting is the hard part; start for just 2 minutes.', hi: 'शुरू करना ही मुश्किल है; बस 2 मिनट शुरू करो।' },
  energy: { en: 'A tiny step on a tired day still counts.', hi: 'थके दिन का छोटा कदम भी गिना जाता है।' },
  other: { en: 'One tiny step keeps the chain alive.', hi: 'एक छोटा कदम सिलसिला ज़िंदा रखता है।' },
  none: { en: 'One tiny step keeps the chain alive.', hi: 'एक छोटा कदम सिलसिला ज़िंदा रखता है।' },
};
/** The gentle "never miss twice" line, or undefined when it does not apply. No blame, just the next tiny step. */
export function nudgeFor(cols: Collections, goalId: string, today: string): L | undefined {
  if (!missedTwice(cols, goalId, today)) return undefined;
  const tip = WHY_TIP[lastWhy(cols, goalId, today) ?? 'none'];
  return { en: `Two "not today"s in a row. Never miss twice: ${tip.en}`, hi: `लगातार दो बार "आज नहीं"। दो बार मत चूको: ${tip.hi}` };
}

// ---------- the 2-minute version ----------
export const TWO_MIN_PREFIX = { en: 'Just 2 minutes: ', hi: 'बस 2 मिनट: ' };
type ActionGoal = { id: string; title: string; nextAction?: string; fullAction?: string | null };
export const isShrunk = (g: ActionGoal) => !!g.fullAction || !!g.nextAction?.startsWith(TWO_MIN_PREFIX.en) || !!g.nextAction?.startsWith(TWO_MIN_PREFIX.hi);
/** The 2-minute version of the next action (stored in one language). */
export function twoMinute(g: ActionGoal, lang: 'en' | 'hi' = 'en'): string {
  const a = g.nextAction?.trim();
  const text = a
    ? (lang === 'hi' ? `"${a}" शुरू करो` : `start "${a}"`)
    : (lang === 'hi' ? `"${g.title}" का अगला कदम एक लाइन में लिखो` : `write the next step for "${g.title}" in one line`);
  return `${TWO_MIN_PREFIX[lang]}${text}`.slice(0, 120);
}
/** Goal patch that swaps in the 2-minute version and keeps the full step to bring back afterwards. Applied only on the person's tap. */
export function shrinkPatch(g: ActionGoal, lang: 'en' | 'hi' = 'en'): Record<string, unknown> & { id: string } {
  return { id: g.id, nextAction: twoMinute(g, lang), fullAction: g.fullAction ?? g.nextAction ?? '' };
}

// ---------- lead measure (4DX scoreboard) ----------
export type LeadGoal = { leadAction?: string; leadPerWeek?: number | null };
export type LeadScore = { action: string; done: number; target: number; left: number; daysLeft: number; status: 'won' | 'on_pace' | 'behind' };
/**
 * Real steps ("Yes") logged this week (Monday to today) against the weekly lead target.
 * on_pace compares with the share of the week used, so Monday morning is never "behind".
 */
export function leadScore(cols: Collections, g: LeadGoal & { id: string }, today: string): LeadScore | null {
  const target = Math.round(Number(g.leadPerWeek ?? 0));
  if (!(target > 0)) return null;
  const days = weekSoFar(today);
  const done = countIn(cols, g.id, days).yes;
  const daysLeft = 7 - days.length;
  const expected = Math.floor((target * (days.length - 1)) / 7); // count only full days already gone
  const status = done >= target ? 'won' : done >= expected ? 'on_pace' : 'behind';
  return { action: (g.leadAction ?? '').trim(), done, target, left: Math.max(0, target - done), daysLeft, status };
}
export function leadLine(s: LeadScore): L {
  const what = s.action ? ` (${s.action})` : '';
  if (s.status === 'won') return { en: `Lead measure won this week: ${s.done}/${s.target}${what}.`, hi: `इस हफ़्ते का मुख्य कदम पूरा: ${s.done}/${s.target}${what}।` };
  const rest = s.daysLeft > 0 ? { en: `${s.left} more in ${s.daysLeft + 1} days including today`, hi: `आज समेत ${s.daysLeft + 1} दिनों में ${s.left} और` } : { en: `${s.left} more today`, hi: `आज ${s.left} और` };
  if (s.status === 'on_pace') return { en: `On pace: ${s.done}/${s.target} this week${what}. ${rest.en}.`, hi: `सही रफ़्तार: इस हफ़्ते ${s.done}/${s.target}${what}। ${rest.hi}।` };
  return { en: `Behind this week: ${s.done}/${s.target}${what}. ${rest.en}.`, hi: `इस हफ़्ते पीछे: ${s.done}/${s.target}${what}। ${rest.hi}।` };
}

// ---------- true encouragement after a log ----------
export function cheer(closer: Closer, moved: number): L {
  if (closer === 'yes') return { en: `That counts. ${moved} day${moved === 1 ? '' : 's'} closer this week.`, hi: `यह गिना गया। इस हफ़्ते ${moved} दिन लक्ष्य के करीब।` };
  if (closer === 'small') return { en: `Small steps add up. ${moved} day${moved === 1 ? '' : 's'} closer this week.`, hi: `छोटे कदम जुड़ते हैं। इस हफ़्ते ${moved} दिन करीब।` };
  return { en: 'Noted, no judgement. What got in the way?', hi: 'लिख लिया, कोई दोष नहीं। क्या आड़े आया?' };
}

// ---------- weekly review summary ----------
export type GoalWeek = Counts & { goalId: string; notes: string[]; whys: NotWhy[] };
/** What happened for one goal over the given days: counts, the "what I did" notes and the "why not" reasons. */
export function goalWeek(cols: Collections, goalId: string, dates: string[]): GoalWeek {
  const logs = logsOf(cols, goalId);
  const c = countIn(cols, goalId, dates);
  const notes = dates.map((d) => logs[d]?.note).filter((n): n is string => !!n);
  const whys = dates.map((d) => logs[d]?.why).filter((w): w is NotWhy => !!w);
  return { goalId, ...c, notes, whys };
}

// ---------- pre-mortem (Gary Klein) ----------
/** Turns the pre-mortem answer into an if-then plan using the chosen obstacle plan. */
export function premortemPlan(reason: string, plan: string, lang: 'en' | 'hi' = 'en'): string {
  const r = reason.trim().replace(/[.।]+$/, '');
  if (!r) return '';
  return (lang === 'hi' ? `अगर "${r}" होने लगे, तो मैं ${plan}।` : `If "${r}" starts to happen, then I will ${plan}.`).slice(0, 200);
}

// ---------- goal science (shown in a collapsed sheet). The wizard's pre-mortem question comes from Gary Klein. ----------
export const GOAL_SCIENCE: { book: string; line: L }[] = [
  { book: 'Locke & Latham, goal-setting theory', line: { en: 'A clear number and a deadline beat "I will do my best".', hi: 'साफ़ संख्या और समय-सीमा "पूरी कोशिश करूँगा" से बेहतर है।' } },
  { book: 'Gabriele Oettingen, Rethinking Positive Thinking (WOOP)', line: { en: 'Picture the goal, then name what will stop you. Dreaming alone drains energy.', hi: 'लक्ष्य सोचो, फिर नाम दो कि क्या रोकेगा। सिर्फ़ सपने ऊर्जा घटाते हैं।' } },
  { book: 'Peter Gollwitzer, implementation intentions', line: { en: 'Decide in advance: "If X happens, then I will do Y."', hi: 'पहले से तय करो: "अगर X हुआ, तो मैं Y करूँगा/करूँगी।"' } },
  { book: 'Teresa Amabile, The Progress Principle', line: { en: 'Seeing small daily progress is the biggest motivator. Log it every day.', hi: 'रोज़ की छोटी प्रगति देखना सबसे बड़ी प्रेरणा है। रोज़ लिखो।' } },
  { book: 'James Clear, Atomic Habits', line: { en: 'Never miss twice, and act as the person you are becoming.', hi: 'दो बार मत चूको, और उस इंसान जैसा करो जो तुम बन रहे हो।' } },
  { book: 'McChesney, Covey & Huling, The 4 Disciplines of Execution', line: { en: 'Track the weekly action you control, not only the final result.', hi: 'सिर्फ़ नतीजा नहीं, वह साप्ताहिक कदम गिनो जो तुम्हारे हाथ में है।' } },
];
