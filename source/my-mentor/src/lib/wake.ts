// Wake-Up Intelligence. Three different times are kept apart and never mixed up:
//   target      - when the person planned to wake (their setting),
//   actual      - when they say they woke (only ever set by their own confirmation),
//   confirmedAt - when they told us (a notification button, the in-app card, or a manually entered time).
// Opening the app is NOT waking up: nothing is recorded until the person confirms. An unanswered day stays "unconfirmed"
// and is reported as "not recorded", never as late. Pure module; rows live in journal_entries as `wake:DATE`.
import { type Collections } from './collections';
import { dateKey, lastNDates } from './metrics';
import type { L } from './wisdom';

export type WakeSource = 'notification' | 'app' | 'manual';
export type WakeRecord = {
  date: string;
  target: string; // HH:MM planned
  actual?: string; // HH:MM confirmed by the person
  confirmedAt?: string; // ISO instant of the confirmation
  source?: WakeSource;
  snoozes: number;
  snoozedUntil?: string; // ISO
  reason?: string;
  sleptAt?: string;
};

export const MAX_SNOOZES = 3;
export const ON_TIME_GRACE = 15; // minutes after target still counted as on time
export const REASONS: { key: string; label: L }[] = [
  { key: 'slept_late', label: { en: 'Slept late', hi: 'देर से सोया' } },
  { key: 'alarm', label: { en: 'Missed the alarm', hi: 'अलार्म छूट गया' } },
  { key: 'tired', label: { en: 'Tired / unwell', hi: 'थकान / तबीयत' } },
  { key: 'travel', label: { en: 'Travel or late work', hi: 'यात्रा या देर तक काम' } },
  { key: 'no_reason', label: { en: 'No real reason', hi: 'कोई ख़ास कारण नहीं' } },
];

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (t: unknown): t is string => typeof t === 'string' && HHMM.test(t);
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const clockOf = (now: Date) => new Date(now.getTime() + 330 * 60000).toISOString().slice(11, 16);

/**
 * The stored record for a day. Rows written by version 1.4.0 recorded the time the app was first OPENED as the wake time;
 * those rows have no `source`, so they are treated as unconfirmed here (the time is ignored, the sleep entry is kept).
 */
export function wakeRecord(cols: Collections, date: string, target: string): WakeRecord {
  const r = cols.journal_entries?.[`wake:${date}`];
  const base: WakeRecord = { date, target, snoozes: 0 };
  if (!r || r.deletedAt) return base;
  const src = r.source === 'notification' || r.source === 'app' || r.source === 'manual' ? r.source : undefined;
  return {
    date,
    target: isTime(r.target) ? r.target : target,
    actual: src && isTime(r.actual) ? r.actual : undefined,
    confirmedAt: src && typeof r.confirmedAt === 'string' ? r.confirmedAt : undefined,
    source: src,
    snoozes: typeof r.snoozes === 'number' ? r.snoozes : 0,
    snoozedUntil: typeof r.snoozedUntil === 'string' ? r.snoozedUntil : undefined,
    reason: typeof r.reason === 'string' ? r.reason : undefined,
    sleptAt: isTime(r.sleptAt) ? r.sleptAt : undefined,
  };
}
export const isConfirmed = (w: WakeRecord) => !!w.actual && !!w.source;

/** "I'm awake" pressed now (notification button or in-app): actual = the moment of pressing. */
export const confirmNowRow = (date: string, target: string, now: Date, source: 'notification' | 'app') => ({
  id: `wake:${date}`, kind: 'wake', date, target, actual: clockOf(now), confirmedAt: now.toISOString(), source, snoozedUntil: null,
});
/** The person tells us the real time later ("I woke at 6:30", entered at 10:00). */
export const confirmManualRow = (date: string, target: string, actual: string, now: Date) => ({
  id: `wake:${date}`, kind: 'wake', date, target, actual, confirmedAt: now.toISOString(), source: 'manual' as const, snoozedUntil: null,
});
/** Snooze: no wake time is recorded. Returns null when the snooze limit is used up. */
export function snoozeRow(w: WakeRecord, minutes: number, now: Date) {
  if (isConfirmed(w) || w.snoozes >= MAX_SNOOZES) return null;
  return { id: `wake:${w.date}`, kind: 'wake', date: w.date, target: w.target, snoozes: w.snoozes + 1, snoozedUntil: new Date(now.getTime() + minutes * 60000).toISOString() };
}

export type WakeState = 'before_target' | 'awaiting' | 'snoozed' | 'confirmed';
/** What the app should show right now. "awaiting" = target has passed and nothing is confirmed: ASK, never assume. */
export function wakeState(w: WakeRecord, now: Date): WakeState {
  if (isConfirmed(w)) return 'confirmed';
  if (w.snoozedUntil && new Date(w.snoozedUntil).getTime() > now.getTime()) return 'snoozed';
  return mins(clockOf(now)) < mins(w.target) ? 'before_target' : 'awaiting';
}

/** Minutes after the target (negative = early). Only meaningful for a confirmed record. */
export const delayMin = (w: WakeRecord) => (w.actual ? mins(w.actual) - mins(w.target) : null);
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${m} min`);
const durHi = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} घंटे ${m % 60 ? `${m % 60} मिनट` : ''}`.trim() : `${m} मिनट`);

/** The mentor's response to a confirmed wake time. Uses "checked in at" only for button presses, where actual = press time. */
export function wakeResponse(w: WakeRecord): L | null {
  const d = delayMin(w);
  if (d === null || !w.actual) return null;
  if (d <= ON_TIME_GRACE)
    return d < -10
      ? { en: `Up at ${w.actual}, ${dur(-d)} before your ${w.target} target. Strong start.`, hi: `${w.actual} बजे उठे, ${w.target} के लक्ष्य से ${durHi(-d)} पहले। बढ़िया शुरुआत।` }
      : { en: `Up at ${w.actual}, on time for your ${w.target} target. Well done.`, hi: `${w.actual} बजे उठे, ${w.target} के लक्ष्य पर समय से। शाबाश।` };
  const verb = w.source === 'manual' ? { en: 'woke at', hi: 'बजे उठे' } : { en: 'checked in at', hi: 'बजे चेक-इन किया' };
  return {
    en: `You planned to wake up at ${w.target}, but ${verb.en} ${w.actual} (${dur(d)} later). What happened today?`,
    hi: `आपने ${w.target} बजे उठने की योजना बनाई थी, पर ${w.actual} ${verb.hi} (${durHi(d)} देर)। आज क्या हुआ?`,
  };
}

/** Shown when the app is opened after the target with nothing confirmed. */
export const ASK_ACTUAL: L = {
  en: "Good morning! We haven't recorded your wake-up time yet. When did you actually wake up?",
  hi: 'सुप्रभात! आपके उठने का समय अभी दर्ज नहीं हुआ है। आप असल में कब उठे?',
};

/** Suggested times for the "when did you wake" chips: the target, then half-hour steps up to (not past) now. */
export function timeChoices(target: string, now: Date): string[] {
  const nowM = mins(clockOf(now));
  const out: string[] = [];
  for (let m = mins(target) - 30; m <= nowM && out.length < 8; m += 30) {
    if (m < 0) continue;
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return out;
}
/** A manually entered wake time must be a real clock time and not in the future. */
export const validActual = (t: string, now: Date) => isTime(t) && mins(t) <= mins(clockOf(now));

export type WakeWeek = { confirmed: number; unconfirmed: number; onTime: number; late: number; avgDelay: number | null; times: (string | null)[]; trend: 'later' | 'earlier' | 'steady' | 'unknown' };
/** Last `n` days ending today. Unconfirmed days are counted separately and never as late. */
export function wakeWeek(cols: Collections, target: string, today = dateKey(), n = 7): WakeWeek {
  const days = lastNDates(n, new Date(`${today}T12:00:00+05:30`));
  const recs = days.map((d) => wakeRecord(cols, d, target));
  const conf = recs.filter(isConfirmed);
  const delays = conf.map((w) => delayMin(w) as number);
  const onTime = delays.filter((d) => d <= ON_TIME_GRACE).length;
  // Trend: the last 3 confirmed days each later than the one before, by 30+ minutes in total (or the reverse).
  const last3 = conf.slice(-3).map((w) => mins(w.actual as string));
  let trend: WakeWeek['trend'] = conf.length < 3 ? 'unknown' : 'steady';
  if (last3.length === 3) {
    if (last3[0] < last3[1] && last3[1] < last3[2] && last3[2] - last3[0] >= 30) trend = 'later';
    else if (last3[0] > last3[1] && last3[1] > last3[2] && last3[0] - last3[2] >= 30) trend = 'earlier';
  }
  return {
    confirmed: conf.length,
    unconfirmed: recs.length - conf.length,
    onTime,
    late: conf.length - onTime,
    avgDelay: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
    times: recs.map((w) => w.actual ?? null),
    trend,
  };
}
export function trendLine(w: WakeWeek): L | null {
  if (w.trend === 'later') return { en: "Your wake-up time has been shifting later over the last three check-ins. Let's get back on track tomorrow.", hi: 'पिछले तीन चेक-इन में आपके उठने का समय लगातार देर होता गया है। कल से फिर पटरी पर आते हैं।' };
  if (w.trend === 'earlier') return { en: 'You have woken earlier three check-ins in a row. Keep it going.', hi: 'लगातार तीन चेक-इन में आप पहले उठे हैं। इसे जारी रखो।' };
  return null;
}

// ---------- Notifications for the wake workflow (pure planning) ----------
export const WAKE_CATEGORY = 'wake';
export type WakeNotif = { atMin: number; at?: Date; kind: 'wake' | 'wake_followup' | 'wake_snooze'; title: L; body: L };
/**
 * For one day: the reminder at the target, up to `followUps` follow-ups 20 minutes apart, or a single snooze alarm.
 * Nothing at all once the day is confirmed. Never an unlimited series.
 */
export function wakeNotifs(w: WakeRecord, followUps: number, now: Date, isToday: boolean): WakeNotif[] {
  if (isToday && isConfirmed(w)) return [];
  const t = mins(w.target);
  const out: WakeNotif[] = [];
  if (isToday && w.snoozedUntil && new Date(w.snoozedUntil).getTime() > now.getTime()) {
    out.push({ atMin: mins(clockOf(new Date(w.snoozedUntil))), at: new Date(w.snoozedUntil), kind: 'wake_snooze', title: { en: 'Snooze is over ⏰', hi: 'स्नूज़ पूरा हुआ ⏰' }, body: { en: 'Time to get up. Tap "I\'m awake" when you are.', hi: 'उठने का समय। उठते ही "मैं जाग गया" दबाओ।' } });
    return out;
  }
  out.push({ atMin: t, kind: 'wake', title: { en: 'Good morning! ⏰', hi: 'सुप्रभात! ⏰' }, body: { en: `It's ${w.target}. Time to get moving. Your goals are waiting.`, hi: `${w.target} बज गए। उठने का समय। आपके लक्ष्य इंतज़ार कर रहे हैं।` } });
  for (let i = 1; i <= Math.max(0, Math.min(2, followUps)); i++)
    out.push({ atMin: t + 20 * i, kind: 'wake_followup', title: { en: 'Are you up?', hi: 'उठ गए?' }, body: { en: 'No wake check-in yet. Tap "I\'m awake", or tell me the real time when you open the app.', hi: 'अभी तक उठने का चेक-इन नहीं हुआ। "मैं जाग गया" दबाओ, या ऐप खोलकर असली समय बताओ।' } });
  return out;
}
