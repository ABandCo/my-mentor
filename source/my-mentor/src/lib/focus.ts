// Focus sessions (Pomodoro / deep work) and the distraction log. The timer is computed from timestamps, never from a
// counting interval, so it stays correct when the phone sleeps or the app is in the background. Rows: journal_entries
// `focus:<id>` and `dist:<id>`. Pure module.
import { type Collections, liveRows } from './collections';
import { dateKey, lastNDates } from './metrics';

export type SessionKind = 'starter' | 'pomodoro' | 'deep' | 'custom';
export const PRESETS: { key: SessionKind; label: string; min: number; breakMin: number; longBreakMin?: number }[] = [
  { key: 'starter', label: 'Just 2 minutes', min: 2, breakMin: 1 },
  { key: 'pomodoro', label: '25 min Pomodoro', min: 25, breakMin: 5, longBreakMin: 15 },
  { key: 'deep', label: '50 min deep work', min: 50, breakMin: 10 },
];
export type Outcome = 'yes' | 'partly' | 'no';
export type Session = {
  id: string; task: string; planMin: number; kind: SessionKind; startedAt: string; endedAt?: string; interruptions: number;
  outcome?: Outcome; stoppedEarly?: boolean; date: string;
};

export const sessionsOf = (cols: Collections): Session[] =>
  liveRows(cols, 'journal_entries', 'createdAt')
    .filter((r) => r.kind === 'focus' && typeof r.startedAt === 'string')
    .map((r) => ({ id: r.id, task: String(r.task ?? ''), planMin: Number(r.planMin) || 25, kind: (r.kind2 as SessionKind) ?? 'custom', startedAt: String(r.startedAt), endedAt: typeof r.endedAt === 'string' ? r.endedAt : undefined, interruptions: Number(r.interruptions) || 0, outcome: r.outcome as Outcome | undefined, stoppedEarly: r.stoppedEarly === true, date: String(r.date ?? '') }));
export const sessionRow = (s: Session) => ({ id: s.id.startsWith('focus:') ? s.id : `focus:${s.id}`, kind: 'focus', kind2: s.kind, task: s.task.slice(0, 80), planMin: s.planMin, startedAt: s.startedAt, endedAt: s.endedAt ?? null, interruptions: s.interruptions, outcome: s.outcome ?? null, stoppedEarly: s.stoppedEarly ?? false, date: s.date });

/** Seconds left, from timestamps. Never negative. */
export const remainingSec = (startedAt: string, planMin: number, now: number) => Math.max(0, Math.round((new Date(startedAt).getTime() + planMin * 60000 - now) / 1000));
export const isRunning = (s: Session) => !s.endedAt;
/** An unfinished session whose time has passed (the app was closed): it must still be asked "did you complete it?". */
export const needsOutcome = (s: Session, now: number) => (!s.endedAt && remainingSec(s.startedAt, s.planMin, now) === 0) || (!!s.endedAt && !s.outcome);
export const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
/** Actual focused minutes: planned time if it ran to the end, else the time until it was stopped. */
export function focusedMin(s: Session): number {
  if (!s.endedAt) return 0;
  const m = Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000);
  return Math.max(0, Math.min(s.planMin, m));
}
/** After 4 pomodoros the break is the long one. */
export const breakFor = (kind: SessionKind, doneToday: number) => {
  const p = PRESETS.find((x) => x.key === kind);
  if (!p) return 5;
  return p.longBreakMin && doneToday > 0 && doneToday % 4 === 0 ? p.longBreakMin : p.breakMin;
};

export function focusSummary(cols: Collections, today = dateKey(), days = 7) {
  const set = new Set(lastNDates(days, new Date(`${today}T12:00:00+05:30`)));
  const ss = sessionsOf(cols).filter((s) => set.has(s.date) && s.endedAt);
  const done = ss.filter((s) => s.outcome === 'yes').length;
  const answered = ss.filter((s) => s.outcome).length;
  return { sessions: ss.length, minutes: ss.reduce((a, s) => a + focusedMin(s), 0), interruptions: ss.reduce((a, s) => a + s.interruptions, 0), completedPct: answered ? Math.round((done / answered) * 100) : null, answered };
}
/** What the plan should learn from the answers: if sessions of a length usually end "no/partly", suggest a shorter one. */
export function planningHint(cols: Collections): string | null {
  const ss = sessionsOf(cols).filter((s) => s.outcome).slice(0, 8);
  if (ss.length < 4) return null;
  const long = ss.filter((s) => s.planMin >= 50);
  if (long.length >= 3 && long.filter((s) => s.outcome !== 'yes').length / long.length >= 0.66) return 'Your 50-minute sessions are often not completed. Try 25-minute sessions for the same task.';
  if (ss.filter((s) => s.outcome === 'yes').length / ss.length >= 0.8) return 'You complete what you plan. You could try a slightly longer session next time.';
  return null;
}

// ---------- distraction log ----------
export type DistKind = 'social' | 'browsing' | 'gaming' | 'mobile' | 'procrastinating';
export const DIST_KINDS: { key: DistKind; label: string }[] = [
  { key: 'social', label: 'Social media' },
  { key: 'browsing', label: 'Unnecessary browsing' },
  { key: 'gaming', label: 'Gaming' },
  { key: 'mobile', label: 'Unproductive mobile use' },
  { key: 'procrastinating', label: 'Procrastinating' },
];
export type Distraction = { id: string; kind: DistKind; minutes: number; date: string };
export const distractionsOf = (cols: Collections): Distraction[] =>
  liveRows(cols, 'journal_entries', 'createdAt')
    .filter((r) => r.kind === 'distraction' && typeof r.minutes === 'number')
    .map((r) => ({ id: r.id, kind: r.dkind as DistKind, minutes: r.minutes as number, date: String(r.date) }));
export const distractionRow = (id: string, kind: DistKind, minutes: number, date: string) => ({ id: `dist:${id}`, kind: 'distraction', dkind: kind, minutes: Math.max(1, Math.min(600, Math.round(minutes))), date });
export const distractionDay = (cols: Collections, date: string) => distractionsOf(cols).filter((d) => d.date === date).reduce((a, d) => a + d.minutes, 0);
/** Last 7 days, oldest first, with the average over days that have an entry. Days with no entry are "not logged", not zero. */
export function distractionWeek(cols: Collections, today = dateKey()) {
  const days = lastNDates(7, new Date(`${today}T12:00:00+05:30`));
  const all = distractionsOf(cols);
  const per = days.map((d) => { const e = all.filter((x) => x.date === d); return { date: d, minutes: e.reduce((a, x) => a + x.minutes, 0), logged: e.length > 0 }; });
  const logged = per.filter((p) => p.logged);
  return { per, avg: logged.length ? Math.round(logged.reduce((a, p) => a + p.minutes, 0) / logged.length) : null, loggedDays: logged.length };
}
