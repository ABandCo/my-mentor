// Goal Studio logic: guided goal creation, goals that fill themselves from real activity, starter habit packs and the weekly review.
// Design choices come from goal-setting research: specific and difficult goals beat "do your best" (Locke & Latham), a plan for the
// obstacle beats positive thinking alone (Oettingen's WOOP / mental contrasting + if-then plans), and a few focus goals beat many.
// Pure module: no React, no storage; the screens dispatch the rows it returns.
import { type Collections } from './collections';
import { closerOn, goalLogRow, leadScore, movedThisWeek, nudgeFor, type Closer, type LeadScore } from './goal-log';
import { AREAS, type Goal, type Horizon, childrenOf, progressOf, windowFor } from './goals';
import { lastNDates } from './metrics';
import type { L } from './wisdom';

export const MAX_FOCUS_GOALS = 3;
// The daily "Closer today?" log lives in goal-log.ts; these two are re-exported here for Home and the widget.
export { closerOn, goalLogRow };

// ---------- goals that fill themselves ----------
/** Where a goal's "current" number comes from. 'manual' = the person updates it. */
export type Source = 'manual' | 'billing' | 'focus_min' | 'posts' | 'habit_done';
export const SOURCES: { key: Source; label: L; unit: string }[] = [
  { key: 'manual', label: { en: 'I update it myself', hi: 'मैं खुद अपडेट करूँगा/करूँगी' }, unit: '' },
  { key: 'billing', label: { en: 'My tentative billing this month', hi: 'इस महीने की मेरी संभावित बिलिंग' }, unit: '₹' },
  { key: 'focus_min', label: { en: 'Focus minutes this week', hi: 'इस हफ़्ते के फ़ोकस मिनट' }, unit: 'min' },
  { key: 'posts', label: { en: 'Content posted this week', hi: 'इस हफ़्ते पोस्ट किया कंटेंट' }, unit: 'posts' },
  { key: 'habit_done', label: { en: 'A habit done this week', hi: 'इस हफ़्ते पूरी हुई आदत' }, unit: 'days' },
];
/** Real numbers measured from the person's own records (the screen computes these once and passes them in). */
export type Measures = { billingMonth: number; focusMinWeek: number; postsWeek: number; habitDoneWeek: (habitId: string) => number };
export type StudioGoal = Goal & {
  source?: Source; wish?: string; obstacle?: string; ifThen?: string; nextAction?: string; step?: number; focus?: boolean;
  /** "I am becoming someone who..." (Atomic Habits identity line). */
  identity?: string;
  /** Pre-mortem answer: the most likely reason it would fail. */
  premortem?: string;
  /** Lead measure (4DX): the key weekly action and how many times a week. */
  leadAction?: string; leadPerWeek?: number | null;
  /** When the next action was shrunk to a 2-minute version, the full step waits here. */
  fullAction?: string | null;
};

/** A goal with a source shows the measured number instead of the stored one. Manual goals are untouched. */
export function withAuto<T extends StudioGoal>(goals: T[], m: Measures): T[] {
  return goals.map((g) => {
    if (!g.source || g.source === 'manual') return g;
    const v = g.source === 'billing' ? m.billingMonth : g.source === 'focus_min' ? m.focusMinWeek : g.source === 'posts' ? m.postsWeek : (g.habitIds?.[0] ? m.habitDoneWeek(g.habitIds[0]) : 0);
    return { ...g, current: v };
  });
}
export const isAuto = (g: StudioGoal) => !!g.source && g.source !== 'manual';

/** Habit-done days in the last 7 days, from the habit log. */
export const habitDoneInWeek = (logs: Record<string, Record<string, string>>, habitId: string, today: string) =>
  lastNDates(7, new Date(`${today}T12:00:00+05:30`)).filter((d) => logs[d]?.[habitId] === 'done').length;

// ---------- encouragement that is true: how close is the next milestone ----------
/** "2 more to reach the halfway mark": the goal-gradient effect, computed from real numbers only. */
export function nextMilestone(g: StudioGoal): L | null {
  if (!g.target || g.target <= 0 || g.status === 'done') return null;
  const cur = g.current ?? 0;
  const pct = cur / g.target;
  if (pct >= 1) return { en: 'Target reached. Mark it done or set a higher one.', hi: 'लक्ष्य पूरा। इसे पूरा चिह्नित करो या ऊँचा लक्ष्य रखो।' };
  const marks = [0.25, 0.5, 0.75, 1];
  const next = marks.find((x) => pct < x)!;
  const need = Math.ceil(g.target * next - cur);
  const u = g.unit ? ` ${g.unit}` : '';
  const name = next === 1 ? { en: 'the target', hi: 'लक्ष्य' } : { en: `${Math.round(next * 100)}%`, hi: `${Math.round(next * 100)}%` };
  return { en: `${need}${u} more to reach ${name.en}.`, hi: `${name.hi} तक पहुँचने में ${need}${u} और।` };
}

// ---------- templates ----------
export type Template = {
  key: string;
  area: string;
  emoji: string;
  title: L;
  horizon: Horizon;
  target?: number;
  unit?: string;
  source?: Source;
  why: L;
  obstacle: string;
  firstAction: L;
  /** Index into HABIT_PACKS habits to offer, if any. */
  habit?: { name: string; emoji: string; min: string };
};
export const TEMPLATES: Template[] = [
  { key: 'bill10l', area: 'practice', emoji: '💼', title: { en: 'Bill ₹10 lakh this month', hi: 'इस महीने ₹10 लाख की बिलिंग' }, horizon: 'month', target: 1000000, unit: '₹', source: 'billing', why: { en: 'Fund the practice and the family\'s future.', hi: 'प्रैक्टिस और परिवार का भविष्य मज़बूत करना।' }, obstacle: 'time', firstAction: { en: 'List every pending invoice and raise the biggest one today.', hi: 'सारे बाकी इनवॉइस लिखो और आज सबसे बड़ा बनाओ।' }, habit: { name: 'Raise or chase one invoice', emoji: '🧾', min: 'Open the billing list' } },
  { key: 'content', area: 'practice', emoji: '✍️', title: { en: 'Publish 12 posts this month', hi: 'इस महीने 12 पोस्ट पब्लिश करो' }, horizon: 'month', target: 12, unit: 'posts', source: 'posts', why: { en: 'Be known for GST litigation and bring in the right clients.', hi: 'GST मुक़दमेबाज़ी में पहचान बनाना और सही क्लाइंट लाना।' }, obstacle: 'procrastination', firstAction: { en: 'Ask AI for 3 post drafts and schedule them.', hi: 'AI से 3 पोस्ट के ड्राफ़्ट बनवाओ और शेड्यूल करो।' }, habit: { name: 'One content piece', emoji: '✍️', min: 'Write 3 lines' } },
  { key: 'network', area: 'practice', emoji: '🤝', title: { en: 'Meet or call 8 people this month', hi: 'इस महीने 8 लोगों से मिलो या बात करो' }, horizon: 'month', target: 8, unit: 'people', why: { en: 'A strong network builds a strong career.', hi: 'मज़बूत नेटवर्क से मज़बूत करियर बनता है।' }, obstacle: 'phone', firstAction: { en: 'Message one friend or client and fix a dinner or call.', hi: 'एक मित्र/क्लाइंट को मैसेज करो और डिनर या कॉल तय करो।' } },
  { key: 'gym', area: 'health', emoji: '🏋️', title: { en: 'Gym 12 times this month', hi: 'इस महीने 12 बार जिम' }, horizon: 'month', target: 12, unit: 'sessions', source: 'habit_done', why: { en: 'Energy, strength and long-term health for the family.', hi: 'परिवार के लिए ऊर्जा, ताक़त और लंबी सेहत।' }, obstacle: 'tired', firstAction: { en: 'Pick 3 gym days and put them in the planner.', hi: 'जिम के 3 दिन चुनो और प्लानर में डालो।' }, habit: { name: 'Gym', emoji: '🏋️', min: 'Put your shoes on and go' } },
  { key: 'walk', area: 'health', emoji: '🚶', title: { en: 'Walk 20 minutes, 5 days a week', hi: 'हफ़्ते में 5 दिन 20 मिनट टहलो' }, horizon: 'week', target: 5, unit: 'days', source: 'habit_done', why: { en: 'The easiest health habit to keep.', hi: 'सबसे आसान सेहत की आदत।' }, obstacle: 'tired', firstAction: { en: 'Walk 10 minutes after tea today.', hi: 'आज चाय के बाद 10 मिनट टहलो।' }, habit: { name: 'Walk 20 minutes', emoji: '🚶', min: '5-minute walk' } },
  { key: 'sleep', area: 'health', emoji: '😴', title: { en: 'Sleep by 11 pm, 5 nights a week', hi: 'हफ़्ते में 5 रातें 11 बजे तक सोओ' }, horizon: 'week', target: 5, unit: 'nights', source: 'habit_done', why: { en: 'Everything else gets easier when you sleep well.', hi: 'अच्छी नींद से बाकी सब आसान हो जाता है।' }, obstacle: 'phone', firstAction: { en: 'Charge the phone outside the bedroom tonight.', hi: 'आज रात फ़ोन बेडरूम के बाहर चार्ज करो।' }, habit: { name: 'Phone away by 10:45', emoji: '📵', min: 'Phone in another room' } },
  { key: 'screen', area: 'personal', emoji: '📵', title: { en: 'Scrolling under 60 minutes a day', hi: 'स्क्रॉलिंग रोज़ 60 मिनट से कम' }, horizon: 'month', why: { en: 'Get hours back for work, family and health.', hi: 'काम, परिवार और सेहत के लिए घंटे वापस पाना।' }, obstacle: 'phone', firstAction: { en: 'Open Time Mentor and set today\'s scrolling limit.', hi: 'Time Mentor खोलो और आज की स्क्रॉलिंग सीमा तय करो।' } },
  { key: 'learn', area: 'learning', emoji: '📚', title: { en: 'Read 20 minutes, 5 days a week', hi: 'हफ़्ते में 5 दिन 20 मिनट पढ़ो' }, horizon: 'week', target: 5, unit: 'days', source: 'habit_done', why: { en: 'Sharper knowledge brings better clients and fees.', hi: 'गहरा ज्ञान बेहतर क्लाइंट और फ़ीस लाता है।' }, obstacle: 'time', firstAction: { en: 'Keep one book or case-law file open on your desk.', hi: 'डेस्क पर एक किताब या केस-लॉ की फ़ाइल खुली रखो।' }, habit: { name: 'Read 20 minutes', emoji: '📖', min: 'Read 1 page' } },
  { key: 'family', area: 'family', emoji: '👨‍👩‍👧', title: { en: 'One real family evening a week', hi: 'हफ़्ते में एक असली पारिवारिक शाम' }, horizon: 'month', target: 4, unit: 'evenings', why: { en: 'Be present for the people this work is for.', hi: 'उन लोगों के लिए मौजूद रहना जिनके लिए यह सब है।' }, obstacle: 'phone', firstAction: { en: 'Fix this week\'s family evening and put it in the planner.', hi: 'इस हफ़्ते की पारिवारिक शाम तय करो और प्लानर में डालो।' } },
  { key: 'product', area: 'practice', emoji: '🚀', title: { en: 'Ship my first digital product in 90 days', hi: '90 दिन में अपना पहला डिजिटल प्रोडक्ट लॉन्च करो' }, horizon: 'quarter', why: { en: 'Income that does not depend on my hours.', hi: 'ऐसी आमदनी जो मेरे घंटों पर निर्भर न हो।' }, obstacle: 'procrastination', firstAction: { en: 'Write the product in one sentence and list 5 steps.', hi: 'प्रोडक्ट एक वाक्य में लिखो और 5 कदम सूचीबद्ध करो।' } },
];

export const OBSTACLES: { key: string; label: L; plan: L }[] = [
  { key: 'phone', label: { en: 'The phone / scrolling', hi: 'फ़ोन / स्क्रॉलिंग' }, plan: { en: 'put the phone in another room and start the first step', hi: 'फ़ोन दूसरे कमरे में रखकर पहला कदम शुरू करूँगा/करूँगी' } },
  { key: 'tired', label: { en: 'I am tired', hi: 'थकान' }, plan: { en: 'do only the 5-minute version, then decide', hi: 'सिर्फ़ 5 मिनट वाला वर्ज़न करूँगा/करूँगी, फिर तय करूँगा/करूँगी' } },
  { key: 'time', label: { en: 'No time', hi: 'समय नहीं' }, plan: { en: 'do the first 10 minutes before opening messages', hi: 'संदेश खोलने से पहले पहले 10 मिनट करूँगा/करूँगी' } },
  { key: 'procrastination', label: { en: 'Putting it off', hi: 'टालमटोल' }, plan: { en: 'start a 10-minute focus timer immediately', hi: 'तुरंत 10 मिनट का फ़ोकस टाइमर चालू करूँगा/करूँगी' } },
  { key: 'forget', label: { en: 'I forget', hi: 'भूल जाता/जाती हूँ' }, plan: { en: 'check the planner right after my morning tea', hi: 'सुबह की चाय के ठीक बाद प्लानर देखूँगा/देखूँगी' } },
];

// ---------- the wizard: input -> rows ----------
export type WizardInput = {
  today: string;
  title: string;
  area: string;
  horizon: Horizon;
  target?: number;
  unit?: string;
  source?: Source;
  why?: string;
  obstacle?: string;
  ifThen?: string;
  firstAction?: string;
  firstActionDay?: string; // YYYY-MM-DD
  habit?: { name: string; emoji: string; min: string } | null;
  due?: string;
  identity?: string;
  premortem?: string;
  leadAction?: string;
  leadPerWeek?: number;
  id: string; // new goal id
  actionId: string; // planner item id
  habitId: string;
  focusCount: number; // how many active focus goals already exist
};
export type WizardResult =
  | { ok: false; error: string }
  | { ok: true; goal: Record<string, unknown>; plannerItem?: Record<string, unknown>; habit?: { habit: { id: string; name: string; emoji: string; createdAt: string }; meta: Record<string, unknown> } };

const isDay = (d?: string) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
/** Validates and builds everything a new goal needs. A goal without a measurable result or a deadline is refused: vague goals do not work. */
export function buildGoal(i: WizardInput): WizardResult {
  const title = i.title.trim();
  if (title.length < 4) return { ok: false, error: 'Write the goal in a few words.' };
  const hasNumber = typeof i.target === 'number' && i.target > 0;
  if (!hasNumber && !i.firstAction?.trim()) return { ok: false, error: 'Give it a number to reach, or at least a first action.' };
  const w = windowFor(i.horizon, i.today);
  const due = isDay(i.due) && (i.due as string) > i.today ? (i.due as string) : w.due;
  const focus = i.focusCount < MAX_FOCUS_GOALS;
  const goal: Record<string, unknown> = {
    id: i.id, title: title.slice(0, 100), area: i.area, horizon: i.horizon, status: 'active', start: i.today, due,
    target: hasNumber ? i.target : null, unit: i.unit ?? '', current: 0, source: i.source ?? 'manual',
    why: (i.why ?? '').trim().slice(0, 160), obstacle: i.obstacle ?? '', ifThen: (i.ifThen ?? '').trim().slice(0, 200),
    nextAction: (i.firstAction ?? '').trim().slice(0, 120), step: 1, focus,
    habitIds: i.habit ? [i.habitId] : [],
    identity: (i.identity ?? '').trim().slice(0, 100), premortem: (i.premortem ?? '').trim().slice(0, 160),
    leadAction: (i.leadAction ?? '').trim().slice(0, 80), leadPerWeek: i.leadPerWeek && i.leadPerWeek > 0 ? Math.min(50, Math.round(i.leadPerWeek)) : null,
  };
  const res: WizardResult = { ok: true, goal };
  if (i.firstAction?.trim()) res.plannerItem = { id: i.actionId, title: i.firstAction.trim().slice(0, 120), date: isDay(i.firstActionDay) ? i.firstActionDay : i.today, priority: 'high', durationMin: 30, done: false, goalId: i.id };
  if (i.habit) res.habit = { habit: { id: i.habitId, name: i.habit.name.slice(0, 60), emoji: i.habit.emoji, createdAt: `${i.today}T06:00:00.000Z` }, meta: { id: i.habitId, minVersion: i.habit.min, purpose: `For my goal: ${title.slice(0, 60)}`, name: i.habit.name.slice(0, 60), emoji: i.habit.emoji } };
  return res;
}
/**
 * Marking a goal's next action done: counts +step for goals the person updates by hand. Auto goals measure themselves.
 * A finished 2-minute version brings the full step back and does not count as a full step.
 */
export function completeAction(g: StudioGoal): Record<string, unknown> {
  if (g.fullAction) return { id: g.id, nextAction: g.fullAction, fullAction: null };
  const patch: Record<string, unknown> = { id: g.id, nextAction: '' };
  if (!isAuto(g) && g.target) patch.current = Math.min(g.target, (g.current ?? 0) + (g.step ?? 1));
  return patch;
}
/** Doing the next action is a recorded step, so it also logs today as closer (a 2-minute version counts as a small step). Never downgrades a "yes". */
export function logForActionDone(cols: Collections, g: StudioGoal, today: string) {
  const want: Closer = g.fullAction ? 'small' : 'yes';
  const had = closerOn(cols, g.id, today);
  if (had === 'yes' || had === want) return null;
  return goalLogRow(g.id, today, want);
}
/** Saving the identity line, why and lead measure on an existing goal (only when the person presses Save). */
export function detailsPatch(id: string, d: { why?: string; identity?: string; leadAction?: string; leadPerWeek?: string | number }) {
  const n = Math.round(Number(d.leadPerWeek ?? 0));
  return { id, why: (d.why ?? '').trim().slice(0, 160), identity: (d.identity ?? '').trim().slice(0, 100), leadAction: (d.leadAction ?? '').trim().slice(0, 80), leadPerWeek: n > 0 ? Math.min(50, n) : null };
}

// ---------- Today list for Home and the widget ----------
export type GoalTodayItem = {
  id: string; title: string; emoji?: string;
  /** 0..100, or null when the goal has no number to measure. */
  pct: number | null;
  closer: Closer | null;
  movedThisWeek: number;
  nudge?: L;
  nextAction?: string;
  lead?: LeadScore;
};
/** The goals shown on Home: active focus goals (or, if none is flagged focus, the first active goals), at most 3. */
export function todayGoals(cols: Collections, m?: Measures): StudioGoal[] {
  const raw = Object.values(cols.goals ?? {}).filter((r) => !r.deletedAt) as StudioGoal[];
  const all = m ? withAuto(raw, m) : raw;
  const active = all.filter((g) => g.status === 'active').sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const focus = active.filter((g) => g.focus);
  const roots = active.filter((g) => !g.parentId);
  return (focus.length ? focus : roots.length ? roots : active).slice(0, MAX_FOCUS_GOALS);
}
export function goalTodayList(cols: Collections, today: string, m?: Measures): GoalTodayItem[] {
  const raw = Object.values(cols.goals ?? {}).filter((r) => !r.deletedAt) as StudioGoal[];
  const all = m ? withAuto(raw, m) : raw;
  const activeAll = all.filter((g) => g.status === 'active');
  return todayGoals(cols, m).map((g) => {
    const hasKids = childrenOf(activeAll, g.id).length > 0;
    const pct = (g.target && g.target > 0) || hasKids || g.status === 'done' ? Math.round(progressOf(g, activeAll) * 100) : null;
    const item: GoalTodayItem = {
      id: g.id, title: g.title, emoji: AREAS.find((a) => a.key === g.area)?.emoji, pct,
      closer: closerOn(cols, g.id, today), movedThisWeek: movedThisWeek(cols, g.id, today),
    };
    const nudge = nudgeFor(cols, g.id, today);
    if (nudge) item.nudge = nudge;
    if (g.nextAction) item.nextAction = g.nextAction;
    const lead = leadScore(cols, g, today);
    if (lead) item.lead = lead;
    return item;
  });
}

// ---------- habit packs (fixes "no habits"): small, with a minimum version, 1-3 at a time ----------
export type PackHabit = { name: string; emoji: string; min: string };
export const HABIT_PACKS: { key: string; title: L; why: L; habits: PackHabit[] }[] = [
  { key: 'morning', title: { en: 'Morning foundation', hi: 'सुबह की नींव' }, why: { en: 'A calm first 30 minutes sets the tone for the day.', hi: 'शांत पहले 30 मिनट पूरे दिन की दिशा तय करते हैं।' }, habits: [{ name: 'Wake by 6:30', emoji: '🌅', min: 'Feet on the floor by 6:45' }, { name: 'Water 8 glasses', emoji: '💧', min: '3 glasses' }, { name: 'Walk 20 minutes', emoji: '🚶', min: '5-minute walk' }] },
  { key: 'practice', title: { en: 'CA practice engine', hi: 'CA प्रैक्टिस इंजन' }, why: { en: 'Billing, time and visibility compound.', hi: 'बिलिंग, समय और पहचान समय के साथ बढ़ते हैं।' }, habits: [{ name: 'Timesheet check', emoji: '⏱️', min: 'Log one entry' }, { name: 'Raise or chase one invoice', emoji: '🧾', min: 'Open the billing list' }, { name: 'One content piece', emoji: '✍️', min: 'Write 3 lines' }] },
  { key: 'evening', title: { en: 'Evening shutdown', hi: 'शाम का शटडाउन' }, why: { en: 'End the day on purpose and sleep better.', hi: 'दिन को सोच-समझकर खत्म करो और बेहतर सोओ।' }, habits: [{ name: 'Plan tomorrow\'s One Thing', emoji: '📝', min: 'One line' }, { name: 'Phone away by 10:45', emoji: '📵', min: 'Phone in another room' }, { name: 'Sleep by 11 pm', emoji: '😴', min: 'Lights out by 11:30' }] },
  { key: 'health', title: { en: 'Move and breathe', hi: 'चलो और साँस लो' }, why: { en: 'Small daily movement beats rare hard workouts.', hi: 'रोज़ की छोटी हलचल, कभी-कभार की भारी कसरत से बेहतर है।' }, habits: [{ name: 'Gym', emoji: '🏋️', min: 'Put your shoes on and go' }, { name: 'Five slow breaths', emoji: '🧘', min: '2 breaths' }] },
  { key: 'family', title: { en: 'Family and growth', hi: 'परिवार और विकास' }, why: { en: 'The people and the learning this work is for.', hi: 'वे लोग और सीख जिनके लिए यह सब है।' }, habits: [{ name: 'Family time', emoji: '👨‍👩‍👧', min: '10 focused minutes' }, { name: 'Read 20 minutes', emoji: '📖', min: 'Read 1 page' }] },
];
export const RECOMMENDED_MAX_HABITS = 3;
/** Which pack habits are not already in the person's list (matched by name). */
export const missingFrom = (pack: { habits: PackHabit[] }, existingNames: string[]) => {
  const have = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  return pack.habits.filter((h) => !have.has(h.name.trim().toLowerCase()));
};
/** A friendly warning when too many habits are active at once (starting small works better). */
export const habitLoadHint = (activeCount: number): L | null =>
  activeCount > 5 ? { en: `You have ${activeCount} active habits. Start with 3: the rest can wait until these feel automatic.`, hi: `आपकी ${activeCount} आदतें चालू हैं। 3 से शुरू करो: बाकी तब जब ये सहज हो जाएँ।` } : null;

// ---------- weekly review ----------
/** Per-goal part of a weekly review (added in 1.8; older reviews have none). */
export type ReviewGoal = { goalId: string; title: string; yes: number; small: number; no: number; lead?: { done: number; target: number } | null; next: string };
export type Review = { week: string; wins: string; blocked: string; next: string; at: string; goals?: ReviewGoal[] };
export const reviewRow = (week: string, r: Omit<Review, 'week' | 'at' | 'goals'>, now: Date, goals?: ReviewGoal[]) => {
  const row: Record<string, unknown> & { id: string; wins: string; blocked: string; next: string } = { id: `grev:${week}`, kind: 'goal_review', week, wins: r.wins.trim().slice(0, 200), blocked: r.blocked.trim().slice(0, 200), next: r.next.trim().slice(0, 200), at: now.toISOString() };
  if (goals?.length) row.goals = goals.slice(0, MAX_FOCUS_GOALS).map((g) => ({ ...g, title: g.title.slice(0, 100), next: g.next.trim().slice(0, 120) }));
  return row;
};
export const reviewsOf = (cols: Collections): Review[] =>
  Object.values(cols.journal_entries ?? {}).filter((r) => !r.deletedAt && r.kind === 'goal_review').map((r) => ({ week: String(r.week), wins: String(r.wins ?? ''), blocked: String(r.blocked ?? ''), next: String(r.next ?? ''), at: String(r.at ?? ''), ...(Array.isArray(r.goals) ? { goals: r.goals as ReviewGoal[] } : {}) })).sort((a, b) => b.week.localeCompare(a.week));
/** Review is due when there are active goals and none was done in the last 7 days. */
export function reviewDue(cols: Collections, activeGoals: number, today: string): boolean {
  if (activeGoals === 0) return false;
  const last = reviewsOf(cols)[0];
  if (!last) return true;
  return Math.floor((new Date(`${today}T12:00:00Z`).getTime() - new Date(last.at).getTime()) / 86400000) >= 7;
}
