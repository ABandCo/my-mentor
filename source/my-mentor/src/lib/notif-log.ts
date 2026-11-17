// Notification history, kept on the phone. Honest statuses for notifications scheduled on the device:
//   scheduled -> due (its time has passed; Android does not tell an app whether it was actually shown)
//             -> delivered (we saw it in the notification tray) -> opened (tapped) -> acted (a button was used).
// "Scheduled" is never reported as "delivered". Pure module; the bridge stores the log in AsyncStorage.
import type { CategoryKey, CatStat } from './brain';

export type LogStatus = 'scheduled' | 'delivered' | 'opened' | 'acted';
export type LogEntry = { id: string; cat: CategoryKey; kind: string; at: number; status: LogStatus; respondedAt?: number };
export type Log = Record<string, LogEntry>;

const KEEP_MS = 21 * 86400000;

/**
 * Replace the future part of the log with the new plan (idempotent: the same plan twice gives the same log) and keep
 * the past as history. Entries older than 21 days are dropped.
 */
export function mergePlan(log: Log, plan: { id: string; cat: CategoryKey; kind: string; at: Date }[], now: number): Log {
  const out: Log = {};
  for (const e of Object.values(log)) if (e.at <= now && e.at > now - KEEP_MS) out[e.id] = e;
  for (const p of plan) if (p.at.getTime() > now && !out[p.id]) out[p.id] = { id: p.id, cat: p.cat, kind: p.kind, at: p.at.getTime(), status: 'scheduled' };
  return out;
}
const RANK: Record<LogStatus, number> = { scheduled: 0, delivered: 1, opened: 2, acted: 3 };
/** Raise an entry's status (never lowers it). Unknown ids are ignored. */
export function mark(log: Log, id: string, status: LogStatus, now: number): Log {
  const e = log[id];
  if (!e || RANK[e.status] >= RANK[status]) return log;
  return { ...log, [id]: { ...e, status, respondedAt: status === 'opened' || status === 'acted' ? now : e.respondedAt } };
}
/** Per-category counts over the last `days`: fired = time has passed; responded = opened or acted. */
export function statsOf(log: Log, now: number, days = 7): Partial<Record<CategoryKey, CatStat>> {
  const out: Partial<Record<CategoryKey, CatStat>> = {};
  for (const e of Object.values(log)) {
    if (e.at > now || e.at < now - days * 86400000) continue;
    const s = (out[e.cat] ??= { fired: 0, responded: 0 });
    s.fired++;
    if (e.status === 'opened' || e.status === 'acted') s.responded++;
  }
  return out;
}
export function totals(log: Log, now: number, days = 7) {
  let upcoming = 0, due = 0, delivered = 0, opened = 0, acted = 0;
  for (const e of Object.values(log)) {
    if (e.at > now) { upcoming++; continue; }
    if (e.at < now - days * 86400000) continue;
    due++;
    if (e.status !== 'scheduled') delivered++;
    if (e.status === 'opened' || e.status === 'acted') opened++;
    if (e.status === 'acted') acted++;
  }
  return { upcoming, due, delivered, opened, acted };
}
