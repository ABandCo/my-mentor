// Data for the two Android home-screen widgets ("My Mentor · Today" and "My Mentor · Goals"). Pure module: the screen that
// knows today's habits/goals builds the payload here and pushes it with updateWidgets() from src/lib/native/mm-native.ts.
// The Kotlin side (modules/mm-native/.../MmWidgets.kt) reads exactly these fields with org.json.

export type Closer = 'yes' | 'small' | 'no';
export type WidgetHabit = { name: string; emoji?: string; done: boolean };
export type WidgetGoal = { title: string; pct: number | null; closer: Closer | null };
export type WidgetPayload = {
  /** Shown on the widget, e.g. "Mon 14 Dec". */
  date: string;
  /** "YYYY-MM-DD" the data is for. The widget greys out done-marks when the phone's date has moved on. */
  day?: string;
  /** One motivating line (Goals widget). */
  line?: string;
  oneThing?: { text: string; done: boolean };
  habits: WidgetHabit[];
  goals: WidgetGoal[];
};

export const WIDGET_LIMITS = { habits: 12, goals: 4, habitName: 24, goalTitle: 40, oneThing: 80, line: 140 } as const;

export type WidgetInput = {
  /** "YYYY-MM-DD" (the app's date key). */
  today: string;
  line?: string | null;
  oneThing?: { text?: string | null; done?: boolean } | null;
  habits?: { name?: string | null; emoji?: string | null; done?: boolean | null }[] | null;
  goals?: { title?: string | null; pct?: number | null; closer?: string | null }[] | null;
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-14" -> "Mon 14 Dec". Falls back to the raw text for anything that is not a date key. */
export function widgetDate(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Collapse spaces and cut to max characters with an ellipsis. */
export function clip(text: string | null | undefined, max: number): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

const pctOf = (p: unknown): number | null => (typeof p === 'number' && Number.isFinite(p) ? Math.max(0, Math.min(100, Math.round(p))) : null);
const closerOf = (c: unknown): Closer | null => (c === 'yes' || c === 'small' || c === 'no' ? c : null);

/** Trim, clean and limit everything so the small widgets stay readable (12 habits, 4 goals). */
export function buildWidgetPayload(input: WidgetInput): WidgetPayload {
  const habits: WidgetHabit[] = [];
  for (const h of input.habits ?? []) {
    const name = clip(h?.name, WIDGET_LIMITS.habitName);
    if (!name) continue;
    const emoji = clip(h?.emoji, 4);
    habits.push({ name, ...(emoji ? { emoji } : {}), done: h?.done === true });
    if (habits.length >= WIDGET_LIMITS.habits) break;
  }
  const goals: WidgetGoal[] = [];
  for (const g of input.goals ?? []) {
    const title = clip(g?.title, WIDGET_LIMITS.goalTitle);
    if (!title) continue;
    goals.push({ title, pct: pctOf(g?.pct), closer: closerOf(g?.closer) });
    if (goals.length >= WIDGET_LIMITS.goals) break;
  }
  const one = clip(input.oneThing?.text, WIDGET_LIMITS.oneThing);
  const line = clip(input.line, WIDGET_LIMITS.line);
  return {
    date: widgetDate(input.today),
    day: input.today,
    ...(line ? { line } : {}),
    ...(one ? { oneThing: { text: one, done: input.oneThing?.done === true } } : {}),
    habits,
    goals,
  };
}
