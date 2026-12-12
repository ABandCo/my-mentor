import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { billedOn, billingPace } from '@/lib/billing';
import { addTone, brainOf, type CategoryKey, type CatStat, responseRates } from '@/lib/brain';
import { liveRows } from '@/lib/collections';
import { configOf, waterOn } from '@/lib/discipline';
import { dateKey, istHour, lastNDates } from '@/lib/metrics';
import { dueContacts, peopleOf } from '@/lib/network';
import { type Log, mark, mergePlan, statsOf } from '@/lib/notif-log';
import type { PlanExtras } from '@/lib/notification-plan';
import { presentedIds, reschedule } from '@/lib/notifications';
import { fixedNotifications, nudgeGap, pickNudge, say } from '@/lib/nudges';
import { registerPush, touchPush } from '@/lib/push';
import { customOf, occasionsOf, timedFor } from '@/lib/reminders';
import { anchorNotifs, dietActive, dietPrefs, starterOf, viewOf } from '@/lib/starter';
import { actionsMap } from '@/lib/starter-data';
import { HourStatus, useStore } from '@/lib/store';
import { confirmNowRow, snoozeRow, wakeNotifs, wakeRecord } from '@/lib/wake';
import type { L } from '@/lib/wisdom';

type Sched = { count: number; next?: Date; error?: string; at?: Date };
type CtxT = { sched: Sched; refresh: () => Promise<void>; log: Log; stats: Partial<Record<CategoryKey, CatStat>> };
const Ctx = createContext<CtxT>({ sched: { count: 0 }, refresh: async () => {}, log: {}, stats: {} });
export const useNotifSchedule = () => useContext(Ctx);

const HANDLED_KEY = 'mymentor.handledNotif';
const LOG_KEY = 'mymentor.notifLog.v1';

/** Facts the reminder planner needs, read from the current data. */
export function extrasFrom(s: ReturnType<typeof useStore>['state'], stats: Partial<Record<CategoryKey, CatStat>> = {}, now = new Date()): PlanExtras {
  const today = dateKey(now);
  const cfg = configOf(s.collections);
  const brain = brainOf(s.collections);
  const lang = cfg.nudgeLang;
  const sayL = (l: L) => say(l, lang);
  const sayT = (l: L) => (lang === 'hi' ? l.hi : lang === 'en' ? l.en : `${l.hi} · ${l.en}`);
  const items = liveRows(s.collections, 'planner_items');

  const events = items
    .filter((r) => typeof r.time === 'string' && typeof r.date === 'string' && (r.date as string) >= today && !r.done)
    .map((r) => ({ day: r.date as string, time: r.time as string, title: String(r.title ?? ''), lead: typeof r.remindMin === 'number' ? (r.remindMin as number) : 15 }));
  // Past hours inside the check-in window, newest first: how many in a row were left unanswered?
  let ignored = 0;
  for (let h = istHour(now) - 1; h >= 6; h--) {
    const v = s.hours[`${today}:${String(h).padStart(2, '0')}`];
    if (!v) continue; // never planned: nothing was asked
    if (v.status) break;
    ignored++;
  }

  // Wake-up workflow for today and the next two days. Today's stops the moment the wake time is confirmed.
  const days = lastNDates(3, new Date(now.getTime() + 2 * 86400000));
  const wake = days.flatMap((day) =>
    wakeNotifs(wakeRecord(s.collections, day, s.profile.wake), brain.wakeFollowUps, now, day === today).map((w) => ({ day, atMin: w.atMin, at: w.at, kind: w.kind, title: sayT(w.title), body: sayL(w.body) })),
  );
  // Exact-time items: deadlines (stop when the task is done), meals, special dates, custom reminders, monthly review.
  const timed = timedFor({
    days,
    items: items.map((r) => ({ title: String(r.title ?? ''), date: String(r.date ?? ''), done: !!r.done, deadline: typeof r.deadline === 'string' ? r.deadline : undefined, postponed: typeof r.postponed === 'number' ? r.postponed : 0 })),
    custom: customOf(s.collections),
    occasions: occasionsOf(s.collections),
    say: sayL,
    sayTitle: sayT,
  }).map((t) => (t.kind === 'deadline' ? { ...t, body: addTone(t.body, lang, brain.personality, t.atMin) } : t));

  // My 7-Day Start: a small notification diet while the habit forms (saved settings are never changed), plus one prompt at the person's routine.
  const sc = starterOf(s.collections);
  const sv = viewOf(sc, today, sc ? actionsMap(s, sc.startedOn, today) : {});
  const diet = dietActive(sc, sv);
  const anchors = sc && diet ? anchorNotifs(sc, sv, days, today, sayL, sayT) : [];
  const prefsNow = diet ? dietPrefs(brain, sv.idx, !!sc?.tiny) : brain;
  const base: PlanExtras = { events, ignoredRecent: ignored, wake, timed: [...timed, ...anchors], brain: { prefs: prefsNow, responseRate: responseRates(stats) } };
  if (s.notif.serverPush) return base; // the server sends nudges and fixed prompts
  const fixed = fixedNotifications(cfg, lang);
  if (!cfg.nudgesOn) return { ...base, fixed };
  const one = s.oneThing[today];
  const open = items.filter((r) => r.date === today && !r.done);
  const due = dueContacts(peopleOf(s.collections), today)[0];
  const pace = billingPace(s.collections, cfg.monthlyTarget, today);
  const onStreak = !!one?.done && ignored === 0;
  return {
    ...base,
    fixed,
    nudges: {
      gapMin: nudgeGap(cfg, ignored, onStreak),
      line: (hour, minute, weekday) => {
        const n = pickNudge({
          role: cfg.role, lang, hour, minute, weekday, oneThing: one?.text, oneThingDone: one?.done, openToday: open.length,
          firstPending: open[0] ? String(open[0].title ?? '') : undefined, waterGlasses: waterOn(s.collections, today), waterTarget: cfg.waterTarget,
          healthGoals: cfg.healthGoals,
          duePerson: due ? { name: due.person.name.split(' ')[0], days: due.daysSince } : undefined,
          billing: cfg.role === 'arpan' ? { total: pace.total, target: pace.target, needPerDay: pace.needPerDay, todayEntered: billedOn(s.collections, today) !== null } : undefined,
        });
        return n && { title: n.title, body: addTone(n.body, lang, brain.personality, hour * 4 + Math.floor(minute / 15)), route: n.route, id: n.id };
      },
    },
  };
}

/** Anything that should cause a reschedule when it changes: open tasks (so a finished task stops its reminders), wake status, settings. */
function signature(s: ReturnType<typeof useStore>['state']): string {
  const today = dateKey();
  const j = s.collections.journal_entries ?? {};
  const items = Object.values(s.collections.planner_items ?? {})
    .filter((r) => !r.deletedAt && String(r.date ?? '') >= today)
    .map((r) => `${r.id}:${r.done ? 1 : 0}:${r.time ?? ''}:${r.deadline ?? ''}:${r.date}:${r.postponed ?? 0}`)
    .join(',');
  const rem = Object.values(j).filter((r) => r.kind === 'reminder' || r.kind === 'occasion').map((r) => `${r.id}:${r.updatedAt}`).join(',');
  return [items, rem, j['starter:cfg']?.updatedAt, Object.keys(s.mood).length, Object.keys(j).filter((k) => k.startsWith('water:') || k.startsWith('eve:') || k.startsWith('focus:')).length, j['cfg:disc']?.updatedAt, j['cfg:brain']?.updatedAt, j[`wake:${today}`]?.updatedAt, s.oneThing[today]?.done ? 1 : 0].join('|');
}

export function NotificationBridge({ children }: { children: ReactNode }) {
  const { state, dispatch, session } = useStore();
  const [sched, setSched] = useState<Sched>({ count: 0 });
  const [log, setLog] = useState<Log>({});
  const logRef = useRef<Log>({});
  const logReady = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const saveLog = useCallback((l: Log) => {
    logRef.current = l;
    setLog(l);
    AsyncStorage.setItem(LOG_KEY, JSON.stringify(l)).catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    const s = stateRef.current;
    if (!s.hydrated || !s.profile.onboardedAt) return;
    if (!logReady.current) {
      try {
        logRef.current = JSON.parse((await AsyncStorage.getItem(LOG_KEY)) ?? '{}');
      } catch {
        logRef.current = {};
      }
      logReady.current = true;
    }
    const now = Date.now();
    // Delivery proof: whatever is sitting in the tray right now was certainly delivered.
    let l = logRef.current;
    for (const id of await presentedIds()) l = mark(l, id, 'delivered', now);
    const r = await reschedule(s.profile, s.notif, extrasFrom(s, statsOf(l, now)));
    if (r.plan) l = mergePlan(l, r.plan.map((p) => ({ id: p.id!, cat: p.cat!, kind: p.data.kind, at: p.at })), now);
    saveLog(l);
    setSched({ count: r.count, next: r.next, error: r.error, at: new Date() });
  }, [saveLog]);

  // Reschedule when anything relevant changes, and whenever the app comes to the foreground.
  const p = state.profile;
  const n = state.notif;
  const sig = signature(state);
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hydrated, p.onboardedAt, p.wake, p.sleep, p.intensiveStart, p.intensiveEnd, p.quietStart, p.quietEnd, n.enabled, n.pausedUntil, n.preEvent, n.weeklyReview, n.followUp, n.easeOff, n.serverPush, sig]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  // Server nudges: register this phone when signed in (and nudges are on). On every foreground tell the server the app was opened.
  const uidNow = session?.user.id;
  const nudgesOn = configOf(state.collections).nudgesOn;
  useEffect(() => {
    if (!state.hydrated || !uidNow || Platform.OS === 'web') return;
    let live = true;
    (async () => {
      const ok = nudgesOn ? await registerPush(uidNow) : false;
      if (live && ok !== !!stateRef.current.notif.serverPush) dispatch({ type: 'setNotif', notif: { serverPush: ok } });
    })();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && touchPush(uidNow));
    return () => {
      live = false;
      sub.remove();
    };
  }, [state.hydrated, uidNow, nudgesOn, dispatch]);

  // Handle taps on notifications and their action buttons (including cold start).
  useEffect(() => {
    if (Platform.OS === 'web' || !state.hydrated) return;
    const handle = async (r: Notifications.NotificationResponse) => {
      const reqId = r.notification.request.identifier;
      const id = `${reqId}:${r.actionIdentifier}`;
      const seen: string[] = JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) ?? '[]');
      if (seen.includes(id)) return; // the same response is delivered again on cold start: act once
      await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...seen, id].slice(-50)));
      const data = r.notification.request.content.data as Record<string, string> | undefined;
      const action = r.actionIdentifier as HourStatus | string;
      const s = stateRef.current;
      const now = new Date();
      let acted = false;

      if (data?.kind === 'hourly' && data.key && (action === 'done' || action === 'partly' || action === 'missed')) {
        dispatch({ type: 'setHourStatus', key: data.key, status: action });
        acted = true;
      }
      // Wake-up buttons. A plain tap on the notification records nothing: the Today card then asks for the real time.
      // A response that arrives on a later day (the phone was off) is ignored rather than stamped onto the wrong day.
      if ((data?.kind === 'wake' || data?.kind === 'wake_followup' || data?.kind === 'wake_snooze') && data.day === dateKey(now)) {
        const w = wakeRecord(s.collections, data.day, s.profile.wake);
        if (action === 'awake' && !w.actual) {
          dispatch({ type: 'col/put', table: 'journal_entries', row: confirmNowRow(data.day, w.target, now, 'notification') });
          acted = true;
        } else if (action === 'snooze10' || action === 'snooze20') {
          const row = snoozeRow(w, action === 'snooze10' ? 10 : 20, now);
          if (row) dispatch({ type: 'col/put', table: 'journal_entries', row });
          acted = true;
        }
      }
      if (!logReady.current) {
        try {
          logRef.current = JSON.parse((await AsyncStorage.getItem(LOG_KEY)) ?? '{}');
        } catch {
          logRef.current = {};
        }
        logReady.current = true;
      }
      saveLog(mark(logRef.current, data?.id ?? reqId, acted ? 'acted' : 'opened', now.getTime()));
      router.navigate((data?.route ? data.route : '/') as never);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => r && handle(r));
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [state.hydrated, dispatch, saveLog]);

  return <Ctx.Provider value={{ sched, refresh, log, stats: statsOf(log, Date.now()) }}>{children}</Ctx.Provider>;
}
