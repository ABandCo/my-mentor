// Reads what the person really did on each day (recorded taps only) for the 7-Day Start. Opening the app is never an action.
import { evening_has } from './starter-helpers';
import { waterOn } from './discipline';
import { sessionsOf } from './focus';
import { dateKey } from './metrics';
import { type DayActions, starterOf } from './starter';
import type { State } from './store';
import { wakeRecord, isConfirmed } from './wake';

export function actionsOn(s: State, date: string): DayActions {
  const cols = s.collections;
  const cfg = starterOf(cols);
  const hasHabit = Object.values(s.habitLogs[date] ?? {}).some((v) => v === 'done' || v === 'partial');
  return {
    mood: !!s.mood[date],
    onething: !!s.oneThing[date]?.text,
    water: waterOn(cols, date) > 0,
    focus: sessionsOf(cols).some((x) => x.date === date),
    evening: evening_has(cols, date),
    habit: hasHabit,
    review: cfg?.reviewedOn === date,
    wake: isConfirmed(wakeRecord(cols, date, s.profile.wake)),
  };
}
export function actionsMap(s: State, from: string, to = dateKey()): Record<string, DayActions> {
  const out: Record<string, DayActions> = {};
  const a = Math.floor(new Date(`${from}T12:00:00Z`).getTime() / 86400000);
  const b = Math.floor(new Date(`${to}T12:00:00Z`).getTime() / 86400000);
  for (let d = Math.max(a, b - 60); d <= b; d++) {
    const k = new Date(d * 86400000 + 43200000).toISOString().slice(0, 10);
    out[k] = actionsOn(s, k);
  }
  return out;
}
