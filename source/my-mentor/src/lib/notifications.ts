// Accountability notifications, scheduled on the phone itself (works offline, no server needed).
// We schedule one-off notifications for the next DAYS days and reschedule whenever the app opens or
// settings change. If the app isn't opened for DAYS days, nudges stop by themselves (ignored nudges don't help).
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { HOURLY_CATEGORY, NotifSettings, PlanExtras, type Planned, planNotifications, WAKE_ACTIONS } from './notification-plan';
import type { Profile } from './store';

export { DAYS, HOURLY_CATEGORY, planNotifications, WAKE_ACTIONS } from './notification-plan';
export type { NotifSettings, PlanExtras, Planned } from './notification-plan';

export const CHANNEL = 'checkins';

let channelReady = false;
async function ensureSetup() {
  if (channelReady || Platform.OS === 'web') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Check-ins and reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#4F7A63',
    });
  }
  await Notifications.setNotificationCategoryAsync(HOURLY_CATEGORY, [
    { identifier: 'done', buttonTitle: '✓ Done', options: { opensAppToForeground: true } },
    { identifier: 'partly', buttonTitle: '◐ Partly', options: { opensAppToForeground: true } },
    { identifier: 'missed', buttonTitle: '✕ Missed', options: { opensAppToForeground: true } },
  ]);
  // Wake-up: confirm or snooze straight from the notification. Opening the app alone never records a wake time.
  await Notifications.setNotificationCategoryAsync(WAKE_ACTIONS, [
    { identifier: 'awake', buttonTitle: "☀ I'm awake", options: { opensAppToForeground: true } },
    { identifier: 'snooze10', buttonTitle: 'Snooze 10', options: { opensAppToForeground: true } },
    { identifier: 'snooze20', buttonTitle: 'Snooze 20', options: { opensAppToForeground: true } },
  ]);
  channelReady = true;
}

export function installForegroundHandler() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function permissionStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  const r = await Notifications.getPermissionsAsync();
  return r.granted ? 'granted' : r.canAskAgain ? 'undetermined' : 'denied';
}

// Reschedules run strictly one after another. Two overlapping runs (settings change + app foreground) could otherwise
// both cancel and then both schedule, doubling every notification.
let chain: Promise<unknown> = Promise.resolve();
export type RescheduleResult = { count: number; next?: Date; error?: string; plan?: Planned[] };

/** Replace everything scheduled with a fresh plan. Each notification has a stable identifier, so the same plan can never exist twice. */
export function reschedule(p: Profile, s: NotifSettings, x: PlanExtras = {}): Promise<RescheduleResult> {
  const run = async (): Promise<RescheduleResult> => {
    if (Platform.OS === 'web') return { count: 0, error: 'Notifications only work in the Android app.' };
    try {
      if ((await permissionStatus()) !== 'granted') {
        await Notifications.cancelAllScheduledNotificationsAsync();
        return { count: 0, error: 'Notification permission is off.' };
      }
      await ensureSetup();
      await Notifications.cancelAllScheduledNotificationsAsync();
      const plan = planNotifications(p, s, new Date(), x);
      let failed = 0;
      for (const n of plan) {
        try {
          await Notifications.scheduleNotificationAsync({
            identifier: n.id,
            content: { title: n.title, body: n.body, data: n.data, categoryIdentifier: n.category, sound: true },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL },
          });
        } catch {
          failed++; // one bad entry must not stop the rest
        }
      }
      return { count: plan.length - failed, next: plan[0]?.at, plan, error: failed ? `${failed} reminders could not be scheduled.` : undefined };
    } catch (e) {
      return { count: 0, error: e instanceof Error ? e.message : String(e) };
    }
  };
  const next = chain.then(run, run);
  chain = next.catch(() => undefined);
  return next;
}

/** Ids of our notifications that are in the phone's tray right now (the only delivery proof Android gives a local app). */
export async function presentedIds(): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  try {
    return (await Notifications.getPresentedNotificationsAsync()).map((n) => n.request.identifier);
  } catch {
    return [];
  }
}
/** What the system really holds right now (used by the delivery check in My Notification Brain). */
export async function scheduledCount(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).length;
  } catch {
    return null;
  }
}

export async function sendTest(seconds = 5) {
  await ensureSetup();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test check-in ✓',
      body: 'If you can see this, notifications work. Tap a button to try it.',
      data: { kind: 'test' },
      categoryIdentifier: HOURLY_CATEGORY,
      sound: true,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
  });
}

/** One immediate local notification (used for the late-wake push). */
export async function notifyNow(title: string, body: string) {
  if (Platform.OS === 'web' || (await permissionStatus()) !== 'granted') return;
  await ensureSetup();
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { kind: 'wake' }, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
}
