// The numbers goals can fill themselves from, measured from the person's own records.
import { useMemo } from 'react';

import { billingPace } from './billing';
import { configOf } from './discipline';
import { focusSummary } from './focus';
import { habitDoneInWeek } from './goal-studio';
import { dateKey } from './metrics';
import { pipelineOf, weekKey } from './pipeline';
import { useStore } from './store';

export function useMeasures() {
  const { state } = useStore();
  const today = dateKey();
  return useMemo(() => {
    const cols = state.collections;
    const cfg = configOf(cols);
    return {
      billingMonth: billingPace(cols, cfg.monthlyTarget, today).total,
      focusMinWeek: focusSummary(cols, today, 7).minutes,
      postsWeek: pipelineOf(cols, weekKey(today)).filter((i) => i.status === 'posted').length,
      habitDoneWeek: (id: string) => habitDoneInWeek(state.habitLogs as Record<string, Record<string, string>>, id, today),
    };
  }, [state.collections, state.habitLogs, today]);
}
