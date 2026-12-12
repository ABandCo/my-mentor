// "My Notification Brain": each person configures their own mentor. Categories can be switched on/off, limited per day,
// given a time window, days and a priority; a personality sets the tone. The engine then decides WHICH planned
// notifications are actually scheduled: it scores every candidate, keeps the important ones, and drops the rest so a
// low-priority reminder can never crowd out a critical one. Pure module (unit-tested). Preferences live in the
// journal_entries row `cfg:brain`, so they sync per person.
import { type Collections } from './collections';
import type { L } from './wisdom';

export type CategoryKey =
  | 'morning_motivation' | 'wake' | 'fitness' | 'water' | 'food' | 'work' | 'daily_targets' | 'pending_tasks' | 'procrastination' | 'financial'
  | 'learning' | 'family' | 'personal_dev' | 'evening_review' | 'sleep' | 'weekly_review' | 'monthly_review' | 'special' | 'couple' | 'custom';

export type Priority = 1 | 2 | 3; // 1 low, 2 normal, 3 high
export type CategoryDef = { key: CategoryKey; label: L; emoji: string; priority: Priority; max: number };
/** Defaults: accountability and deadlines are high; ambient reminders are low and capped. */
export const CATEGORIES: CategoryDef[] = [
  { key: 'wake', label: { en: 'Wake-up accountability', hi: 'उठने की जवाबदेही' }, emoji: '⏰', priority: 3, max: 4 },
  { key: 'morning_motivation', label: { en: 'Morning motivation', hi: 'सुबह की प्रेरणा' }, emoji: '🌅', priority: 2, max: 1 },
  { key: 'fitness', label: { en: 'Exercise and fitness', hi: 'व्यायाम और फ़िटनेस' }, emoji: '🏋️', priority: 2, max: 2 },
  { key: 'water', label: { en: 'Water reminders', hi: 'पानी की याद' }, emoji: '💧', priority: 1, max: 4 },
  { key: 'food', label: { en: 'Food and meal discipline', hi: 'भोजन का अनुशासन' }, emoji: '🍽️', priority: 1, max: 3 },
  { key: 'work', label: { en: 'Work productivity', hi: 'काम की उत्पादकता' }, emoji: '💼', priority: 2, max: 12 },
  { key: 'daily_targets', label: { en: 'Daily targets', hi: 'रोज़ के लक्ष्य' }, emoji: '🎯', priority: 3, max: 3 },
  { key: 'pending_tasks', label: { en: 'Pending tasks and deadlines', hi: 'बाकी काम और समय-सीमा' }, emoji: '📌', priority: 3, max: 8 },
  { key: 'procrastination', label: { en: 'Procrastination warnings', hi: 'टालमटोल की चेतावनी' }, emoji: '🚦', priority: 2, max: 2 },
  { key: 'financial', label: { en: 'Financial discipline', hi: 'आर्थिक अनुशासन' }, emoji: '₹', priority: 2, max: 2 },
  { key: 'learning', label: { en: 'Learning and reading', hi: 'सीखना और पढ़ना' }, emoji: '📚', priority: 1, max: 2 },
  { key: 'family', label: { en: 'Family time', hi: 'परिवार का समय' }, emoji: '👨‍👩‍👧', priority: 2, max: 2 },
  { key: 'personal_dev', label: { en: 'Personal development', hi: 'व्यक्तिगत विकास' }, emoji: '🌱', priority: 1, max: 3 },
  { key: 'evening_review', label: { en: 'Evening review', hi: 'शाम की समीक्षा' }, emoji: '🌙', priority: 3, max: 2 },
  { key: 'sleep', label: { en: 'Sleep reminders', hi: 'सोने की याद' }, emoji: '😴', priority: 2, max: 2 },
  { key: 'weekly_review', label: { en: 'Weekly performance review', hi: 'साप्ताहिक समीक्षा' }, emoji: '🗓️', priority: 2, max: 1 },
  { key: 'monthly_review', label: { en: 'Monthly goal review', hi: 'मासिक लक्ष्य समीक्षा' }, emoji: '📈', priority: 2, max: 1 },
  { key: 'special', label: { en: 'Special occasions', hi: 'ख़ास अवसर' }, emoji: '🎉', priority: 3, max: 3 },
  { key: 'couple', label: { en: 'Couple motivation', hi: 'साथी के साथ' }, emoji: '💞', priority: 2, max: 2 },
  { key: 'custom', label: { en: 'Custom reminders', hi: 'अपने रिमाइंडर' }, emoji: '🔔', priority: 3, max: 10 },
];
export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);
const DEF = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<CategoryKey, CategoryDef>;

export type Personality = 'friendly' | 'strict' | 'motivational' | 'professional' | 'funny' | 'challenging' | 'calm';
export const PERSONALITIES: { key: Personality; label: L; closer: L[] }[] = [
  { key: 'friendly', label: { en: 'Friendly and caring', hi: 'दोस्ताना और स्नेही' }, closer: [{ en: "You've got this.", hi: 'आप कर लोगे।' }, { en: "I'm with you.", hi: 'मैं साथ हूँ।' }] },
  { key: 'strict', label: { en: 'Strict mentor', hi: 'सख़्त गुरु' }, closer: [{ en: 'No excuses.', hi: 'कोई बहाना नहीं।' }, { en: 'Do it now.', hi: 'अभी करो।' }] },
  { key: 'motivational', label: { en: 'Motivational coach', hi: 'प्रेरक कोच' }, closer: [{ en: 'One step now beats ten later.', hi: 'अभी का एक कदम बाद के दस से बेहतर है।' }, { en: 'Consistency beats motivation.', hi: 'निरंतरता प्रेरणा से बड़ी है।' }] },
  { key: 'professional', label: { en: 'Professional and disciplined', hi: 'पेशेवर और अनुशासित' }, closer: [{ en: 'Next action, please.', hi: 'अगला कदम तय करो।' }] },
  { key: 'funny', label: { en: 'Funny and light', hi: 'मज़ेदार और हल्का' }, closer: [{ en: 'Your future self is watching. Wave.', hi: 'भविष्य वाला आप देख रहा है। हाथ हिला दो।' }, { en: 'The task will not do itself. I checked.', hi: 'काम खुद नहीं होगा। मैंने देख लिया है।' }] },
  { key: 'challenging', label: { en: 'Challenging and competitive', hi: 'चुनौती देने वाला' }, closer: [{ en: 'Beat yesterday.', hi: 'कल से बेहतर करो।' }, { en: 'Prove it today.', hi: 'आज करके दिखाओ।' }] },
  { key: 'calm', label: { en: 'Calm and supportive', hi: 'शांत और सहायक' }, closer: [{ en: 'One breath, then begin.', hi: 'एक साँस लो, फिर शुरू करो।' }, { en: 'Small and steady.', hi: 'धीरे, पर लगातार।' }] },
];

export type CatPref = { on: boolean; max: number; priority: Priority; start?: string; end?: string; days?: number[] };
export type BrainPrefs = {
  personality: Personality;
  /** The person's own standing instructions to the mentor, e.g. "Don't allow me to make excuses." */
  instructions: string;
  /** Hard ceiling on notifications per day, across all categories. */
  dailyCap: number;
  /** Follow-up reminders after an unanswered wake-up (0, 1 or 2). */
  wakeFollowUps: number;
  cats: Record<CategoryKey, CatPref>;
};
export const DEFAULT_BRAIN: BrainPrefs = {
  personality: 'strict',
  instructions: '',
  dailyCap: 30,
  wakeFollowUps: 1,
  cats: Object.fromEntries(CATEGORIES.map((c) => [c.key, { on: true, max: c.max, priority: c.priority }])) as Record<CategoryKey, CatPref>,
};
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const clampInt = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);

/** Read and sanitise the stored preferences (anything missing or malformed falls back to the default). */
export function brainOf(cols: Collections): BrainPrefs {
  const r = cols.journal_entries?.['cfg:brain'];
  if (!r || r.deletedAt) return DEFAULT_BRAIN;
  const raw = (r.cats ?? {}) as Record<string, Partial<CatPref>>;
  const cats = {} as Record<CategoryKey, CatPref>;
  for (const c of CATEGORIES) {
    const x = raw[c.key] ?? {};
    cats[c.key] = {
      on: x.on !== false,
      max: clampInt(x.max, 1, 20, c.max),
      priority: (x.priority === 1 || x.priority === 2 || x.priority === 3 ? x.priority : c.priority) as Priority,
      start: typeof x.start === 'string' && HHMM.test(x.start) ? x.start : undefined,
      end: typeof x.end === 'string' && HHMM.test(x.end) ? x.end : undefined,
      days: Array.isArray(x.days) && x.days.length ? x.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : undefined,
    };
  }
  return {
    personality: PERSONALITIES.some((p) => p.key === r.personality) ? (r.personality as Personality) : DEFAULT_BRAIN.personality,
    instructions: typeof r.instructions === 'string' ? r.instructions.slice(0, 400) : '',
    dailyCap: clampInt(r.dailyCap, 5, 80, DEFAULT_BRAIN.dailyCap),
    wakeFollowUps: clampInt(r.wakeFollowUps, 0, 2, DEFAULT_BRAIN.wakeFollowUps),
    cats,
  };
}
export const brainRow = (b: BrainPrefs) => ({ id: 'cfg:brain', kind: 'config', personality: b.personality, instructions: b.instructions, dailyCap: b.dailyCap, wakeFollowUps: b.wakeFollowUps, cats: b.cats });

/** Add the personality's short closing line to a message (deterministic per slot so the same notification is stable). */
export function withTone(body: L, personality: Personality, seed: number): L {
  const p = PERSONALITIES.find((x) => x.key === personality);
  if (!p) return body;
  const c = p.closer[Math.abs(seed) % p.closer.length];
  return { en: `${body.en} ${c.en}`, hi: `${body.hi} ${c.hi}` };
}

// ---------- which category a notification belongs to ----------
const KIND_CAT: Record<string, CategoryKey> = {
  wake: 'wake', wake_followup: 'wake', wake_snooze: 'wake',
  morning: 'morning_motivation', hourly: 'work', followup: 'work', event: 'pending_tasks', deadline: 'pending_tasks',
  evening: 'evening_review', weekly: 'weekly_review', monthly: 'monthly_review', timesheet: 'financial', detox: 'sleep',
  meal: 'food', anchor: 'daily_targets', occasion: 'special', custom: 'custom', postponed: 'procrastination', focus_end: 'work',
};
/** Nudge template ids (see nudges.ts) to categories. A test checks that every template id is mapped. */
const NUDGE_CAT: Record<string, CategoryKey> = {
  'a-water': 'water', 'a-m1': 'daily_targets', 'a-m2': 'pending_tasks', 'a-m3': 'work', 'a-a1': 'work', 'a-a2': 'financial', 'a-a3': 'work',
  'a-a4': 'procrastination', 'a-e1': 'personal_dev', 'a-e2': 'personal_dev', 'a-e3': 'learning', 'a-e4': 'pending_tasks', 'a-n1': 'sleep',
  'p-m1': 'work', 'p-m2': 'fitness', 'p-a1': 'work', 'p-a2': 'personal_dev', 'p-client': 'work', 'p-e1': 'family', 'p-e2': 'couple', 'p-e3': 'personal_dev',
  'p-n1': 'evening_review', 'p-h-ask': 'fitness', 's-talk': 'couple', 's-bill': 'financial', 's-content': 'work', 's-gyaan': 'learning',
};
export function categoryOf(kind: string, nudgeId?: string): CategoryKey {
  if (kind === 'nudge') {
    if (nudgeId && NUDGE_CAT[nudgeId]) return NUDGE_CAT[nudgeId];
    if (nudgeId?.startsWith('p-h-')) return 'fitness';
    return 'work';
  }
  return KIND_CAT[kind] ?? 'custom';
}

// ---------- the decision engine ----------
export type Candidate = { id: string; at: Date; cat: CategoryKey; kind: string; day: string; mins: number; weekday: number; urgency?: number };
/** Things the user explicitly asked for at an exact time are never dropped by caps or collisions. */
const PROTECTED = new Set(['wake', 'wake_snooze', 'custom', 'occasion', 'focus_end']);

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const inWin = (t: number, s: number, e: number) => (s <= e ? t >= s && t <= e : t >= s || t <= e);

/**
 * Priority score (higher = more important), shown to the user in "How decisions are made":
 *   importance   30 × the category's priority (1–3)
 *   urgency      0–40 from the item itself (a deadline one hour away scores more than one five hours away)
 *   response     up to +10 for categories the person usually acts on, down to −10 for ones they usually ignore
 *   load         −2 for each notification already kept that day in the same category (so one category cannot flood)
 */
export function scoreOf(c: Candidate, prefs: BrainPrefs, responseRate: Partial<Record<CategoryKey, number>>, sameCatKept: number): number {
  const pr = prefs.cats[c.cat]?.priority ?? DEF[c.cat].priority;
  const rate = responseRate[c.cat];
  const response = rate === undefined ? 0 : Math.round((rate - 0.5) * 20);
  return 30 * pr + Math.max(0, Math.min(40, c.urgency ?? 0)) + response - 2 * sameCatKept;
}

export type Decision = { keep: Candidate[]; dropped: { id: string; reason: 'category_off' | 'day_off' | 'outside_window' | 'category_cap' | 'daily_cap' | 'collision' | 'duplicate' }[] };
/**
 * Decide what is scheduled. Order of rules:
 *  1. duplicates (same id) are removed, so scheduling twice can never double a notification;
 *  2. categories that are off, not on this weekday, or outside their time window are removed;
 *  3. candidates are ranked by score; two within `gapMin` minutes: the higher score wins;
 *  4. each category's daily maximum and the overall daily cap are applied in score order.
 */
export function decide(cands: Candidate[], prefs: BrainPrefs, responseRate: Partial<Record<CategoryKey, number>> = {}, gapMin = 8): Decision {
  const dropped: Decision['dropped'] = [];
  const seen = new Set<string>();
  const pool: Candidate[] = [];
  for (const c of cands) {
    if (seen.has(c.id)) { dropped.push({ id: c.id, reason: 'duplicate' }); continue; }
    seen.add(c.id);
    const p = prefs.cats[c.cat];
    if (!p?.on) { dropped.push({ id: c.id, reason: 'category_off' }); continue; }
    if (p.days && !p.days.includes(c.weekday)) { dropped.push({ id: c.id, reason: 'day_off' }); continue; }
    if (p.start && p.end && !PROTECTED.has(c.kind) && !inWin(c.mins, toMin(p.start), toMin(p.end))) { dropped.push({ id: c.id, reason: 'outside_window' }); continue; }
    pool.push(c);
  }
  const keep: Candidate[] = [];
  const perDay = new Map<string, number>();
  const perCat = new Map<string, number>();
  const base = (c: Candidate) => scoreOf(c, prefs, responseRate, 0);
  const ranked = [...pool].sort((a, b) => Number(PROTECTED.has(b.kind)) - Number(PROTECTED.has(a.kind)) || base(b) - base(a) || a.at.getTime() - b.at.getTime());
  for (const c of ranked) {
    const prot = PROTECTED.has(c.kind);
    const ck = `${c.day}|${c.cat}`;
    if (!prot) {
      if (keep.some((k) => Math.abs(k.at.getTime() - c.at.getTime()) < gapMin * 60000)) { dropped.push({ id: c.id, reason: 'collision' }); continue; }
      if ((perCat.get(ck) ?? 0) >= prefs.cats[c.cat].max) { dropped.push({ id: c.id, reason: 'category_cap' }); continue; }
      if ((perDay.get(c.day) ?? 0) >= prefs.dailyCap) { dropped.push({ id: c.id, reason: 'daily_cap' }); continue; }
    }
    keep.push(c);
    perCat.set(ck, (perCat.get(ck) ?? 0) + 1);
    perDay.set(c.day, (perDay.get(c.day) ?? 0) + 1);
  }
  keep.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { keep, dropped };
}

// ---------- deadline escalation ----------
/** Reminders for a task due at `deadline` today: "have you started?" 5 h before, then 3 h and 1 h before. Urgency rises. */
export function deadlineSteps(title: string, deadlineMin: number): { atMin: number; urgency: number; title: L; body: L }[] {
  const t = title.length > 40 ? `${title.slice(0, 39)}…` : title;
  const hhmm = `${String(Math.floor(deadlineMin / 60)).padStart(2, '0')}:${String(deadlineMin % 60).padStart(2, '0')}`;
  return [
    { atMin: deadlineMin - 300, urgency: 10, title: { en: 'Have you started?', hi: 'शुरू किया?' }, body: { en: `"${t}" is due at ${hhmm}. Have you started it?`, hi: `"${t}" ${hhmm} बजे तक देना है। क्या शुरू कर दिया?` } },
    { atMin: deadlineMin - 180, urgency: 22, title: { en: 'About three hours left', hi: 'लगभग तीन घंटे बचे' }, body: { en: `"${t}": about three hours left. Let's get this moving.`, hi: `"${t}": लगभग तीन घंटे बचे हैं। इसे आगे बढ़ाओ।` } },
    { atMin: deadlineMin - 60, urgency: 38, title: { en: 'One hour remaining', hi: 'एक घंटा बाकी' }, body: { en: `"${t}": one hour remaining. Focus on finishing it.`, hi: `"${t}": एक घंटा बाकी है। इसे पूरा करने पर ध्यान दो।` } },
  ];
}

// ---------- learning from responses (suggest, never change silently) ----------
export type CatStat = { fired: number; responded: number };
export type Suggestion = { cat: CategoryKey; kind: 'reduce' | 'turn_off'; text: L; patch: Partial<CatPref> };
/**
 * Suggestions from the last 7 days of notification history. Only for non-critical categories, only with enough evidence
 * (6+ fired, none acted on), and only as a suggestion: the person must tap to apply it.
 */
export function suggestionsFrom(stats: Partial<Record<CategoryKey, CatStat>>, prefs: BrainPrefs): Suggestion[] {
  const out: Suggestion[] = [];
  for (const c of CATEGORIES) {
    const s = stats[c.key];
    const p = prefs.cats[c.key];
    if (!s || !p.on || c.key === 'wake' || c.key === 'custom' || c.key === 'special') continue;
    if (s.fired >= 6 && s.responded === 0) {
      if (p.max > 1) out.push({ cat: c.key, kind: 'reduce', patch: { max: 1 }, text: { en: `None of the last ${s.fired} "${c.label.en}" reminders were opened. Reduce them to one a day?`, hi: `पिछले ${s.fired} "${c.label.hi}" रिमाइंडर में से कोई नहीं खोला गया। इन्हें दिन में एक कर दें?` } });
      else out.push({ cat: c.key, kind: 'turn_off', patch: { on: false }, text: { en: `None of the last ${s.fired} "${c.label.en}" reminders were opened. Turn this category off?`, hi: `पिछले ${s.fired} "${c.label.hi}" रिमाइंडर में से कोई नहीं खोला गया। यह श्रेणी बंद कर दें?` } });
    }
  }
  return out;
}
export const responseRates = (stats: Partial<Record<CategoryKey, CatStat>>): Partial<Record<CategoryKey, number>> =>
  Object.fromEntries(Object.entries(stats).filter(([, s]) => (s as CatStat).fired >= 4).map(([k, s]) => [k, (s as CatStat).responded / (s as CatStat).fired]));

/** Tone for text that is already rendered in the chosen language(s) ("both" = Hindi line, newline, English line). */
export function addTone(text: string, lang: 'hi' | 'en' | 'both', personality: Personality, seed: number): string {
  const p = PERSONALITIES.find((x) => x.key === personality);
  if (!p) return text;
  const c = p.closer[Math.abs(seed) % p.closer.length];
  if (lang === 'hi') return `${text} ${c.hi}`;
  if (lang === 'en') return `${text} ${c.en}`;
  const i = text.indexOf('\n');
  return i < 0 ? `${text} ${c.en}` : `${text.slice(0, i)} ${c.hi}\n${text.slice(i + 1)} ${c.en}`;
}
