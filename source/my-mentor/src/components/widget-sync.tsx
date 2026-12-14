// Keeps the two Android home-screen widgets in step with the app: after any change (debounced) and when the app comes
// back to the front. Does nothing on web/iOS or when the native module is missing.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { quoteFor } from '@/lib/day-flow';
import { goalTodayList } from '@/lib/goal-studio';
import { isScheduled } from '@/lib/habit-stats';
import { dateKey } from '@/lib/metrics';
import { available, updateWidgets } from '@/lib/native/mm-native';
import { useStore } from '@/lib/store';
import { useMeasures } from '@/lib/use-measures';
import { buildWidgetPayload } from '@/lib/widget-payload';

export function WidgetSync() {
  const { state } = useStore();
  const m = useMeasures();
  const latest = useRef<() => void>(() => {});

  latest.current = () => {
    if (!available || !state.hydrated) return;
    const today = dateKey();
    const logs = state.habitLogs[today] ?? {};
    const one = state.oneThing[today];
    let goals: { title: string; pct: number | null; closer: string | null }[] = [];
    try {
      goals = goalTodayList(state.collections, today, m).map((g) => ({ title: `${g.emoji ? `${g.emoji} ` : ''}${g.title}`, pct: g.pct, closer: g.closer }));
    } catch {
      goals = [];
    }
    try {
      updateWidgets(
        buildWidgetPayload({
          today,
          line: quoteFor(today).en,
          oneThing: one ? { text: one.text, done: one.done } : null,
          habits: state.habits.filter((h) => isScheduled(h, today)).map((h) => ({ name: h.name, emoji: h.emoji, done: logs[h.id] === 'done' })),
          goals,
        }),
      );
    } catch {
      /* widgets are optional */
    }
  };

  useEffect(() => {
    const t = setTimeout(() => latest.current(), 1500);
    return () => clearTimeout(t);
  }, [state.habits, state.habitLogs, state.oneThing, state.collections, state.hydrated]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' || s === 'background') latest.current();
    });
    return () => sub.remove();
  }, []);

  return null;
}
