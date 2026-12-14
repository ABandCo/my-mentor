// Focus mode: pick a task and a length, run the session, then answer "Did you complete what you planned?".
// The countdown comes from timestamps, and an end-of-session notification is scheduled so it still fires with the screen off.
import * as Notifications from 'expo-notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton, ScreenHeader } from '@/components/kit';
import { Button, Card, Chip, SectionTitle, T, tap } from '@/components/ui';
import { liveRows } from '@/lib/collections';
import {
  DIST_KINDS, PRESETS, type SessionKind, breakFor, distractionRow, distractionWeek, distractionsOf, focusSummary, focusedMin, isRunning, mmss, needsOutcome, planningHint, remainingSec, sessionRow, sessionsOf, type DistKind, type Outcome, type Session,
} from '@/lib/focus';
import { STUCK, stuckRow, stuckWeek, type StuckKey } from '@/lib/day-flow';
import { dateKey } from '@/lib/metrics';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

const FOCUS_NOTIF = 'focus-end';

export default function Focus() {
  const { state, dispatch } = useStore();
  const params = useLocalSearchParams<{ min?: string; start?: string }>();
  const today = dateKey();
  const sessions = useMemo(() => sessionsOf(state.collections), [state.collections]);
  const active = sessions.find(isRunning);
  const [now, setNow] = useState(Date.now());
  const [task, setTask] = useState('');
  const [kind, setKind] = useState<SessionKind>(params.min ? 'custom' : params.start ? 'starter' : 'pomodoro');
  const [stuck, setStuck] = useState<StuckKey | null>(null);
  const [custom, setCustom] = useState(params.min && /^\d+$/.test(params.min) ? params.min : '15');
  const [breakMin, setBreakMin] = useState<number | null>(null);
  const [breakEnd, setBreakEnd] = useState<number | null>(null);
  const [dist, setDist] = useState<{ kind: DistKind; min: string }>({ kind: 'social', min: '' });

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const open = liveRows(state.collections, 'planner_items').filter((r) => r.date === today && !r.done).slice(0, 6);
  const planMin = kind === 'custom' ? Math.max(1, Math.min(180, Number(custom) || 25)) : PRESETS.find((p) => p.key === kind)!.min;
  const put = (s: Session) => dispatch({ type: 'col/put', table: 'journal_entries', row: sessionRow(s) });

  const start = async () => {
    tap('success');
    const s: Session = { id: uid(), task: task.trim() || 'Focus', planMin, kind, startedAt: new Date().toISOString(), interruptions: 0, date: today };
    put(s);
    if (Platform.OS !== 'web') {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: `${FOCUS_NOTIF}:${s.id}`,
          content: { title: 'Focus session finished ✓', body: `"${s.task}": ${planMin} minutes done. Did you complete what you planned?`, data: { kind: 'focus_end', route: '/focus' }, sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: planMin * 60, channelId: 'checkins' },
        });
      } catch {
        /* no permission: the in-app timer still works */
      }
    }
  };
  const finish = async (s: Session, early: boolean) => {
    if (Platform.OS !== 'web') Notifications.cancelScheduledNotificationAsync(`${FOCUS_NOTIF}:${s.id}`).catch(() => {});
    put({ ...s, endedAt: early ? new Date().toISOString() : new Date(new Date(s.startedAt).getTime() + s.planMin * 60000).toISOString(), stoppedEarly: early });
  };
  const answer = (s: Session, outcome: Outcome) => {
    tap(outcome === 'yes' ? 'success' : 'light');
    put({ ...s, outcome });
    const done = sessions.filter((x) => x.date === today && x.endedAt && x.kind === 'pomodoro').length + 1;
    const b = breakFor(s.kind, done);
    setBreakMin(b);
    setBreakEnd(Date.now() + b * 60000);
  };

  const pending = sessions.find((s) => needsOutcome(s, now) && s.id !== active?.id) ?? (active && needsOutcome(active, now) ? active : undefined);
  const week = focusSummary(state.collections, today);
  const dw = distractionWeek(state.collections, today);
  const hint = planningHint(state.collections);
  const todays = sessions.filter((s) => s.date === today && s.endedAt);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Focus" hi="एकाग्रता" left={<IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />} />

        {pending ? (
          <Card tone="honey" style={{ gap: 10 }}>
            <T variant="label" style={{ color: colors.accentText }}>SESSION OVER</T>
            <T variant="h2">Did you complete what you planned?</T>
            <T variant="body">"{pending.task}" · {pending.planMin} min</T>
            {!pending.endedAt ? <Button compact kind="ghost" label="Close the session" onPress={() => finish(pending, false)} /> : null}
            <View style={s.row}>
              <Button compact kind="gold" label="Yes" onPress={() => { if (!pending.endedAt) finish(pending, false); answer(pending, 'yes'); }} />
              <Button compact kind="soft" label="Partly" onPress={() => { if (!pending.endedAt) finish(pending, false); answer(pending, 'partly'); }} />
              <Button compact kind="soft" label="No" onPress={() => { if (!pending.endedAt) finish(pending, false); answer(pending, 'no'); }} />
            </View>
            <T variant="caption">Your answer shapes how long your next sessions should be.</T>
          </Card>
        ) : active ? (
          <Card style={{ gap: 12, alignItems: 'center' }}>
            <T variant="label">{active.task.toUpperCase()}</T>
            <T variant="hero">{mmss(remainingSec(active.startedAt, active.planMin, now))}</T>
            <T variant="caption">{active.planMin} min · {active.interruptions} interruption{active.interruptions === 1 ? '' : 's'}</T>
            <View style={s.row}>
              <Button compact kind="soft" label="I got interrupted" onPress={() => put({ ...active, interruptions: active.interruptions + 1 })} />
              <Button compact kind="ghost" label="Stop early" onPress={() => finish(active, true)} />
            </View>
          </Card>
        ) : breakEnd && breakEnd > now ? (
          <Card tone="sage" style={{ gap: 8, alignItems: 'center' }}>
            <T variant="label">BREAK · {breakMin} MIN</T>
            <T variant="hero">{mmss(Math.round((breakEnd - now) / 1000))}</T>
            <Button compact kind="ghost" label="Skip the break" onPress={() => setBreakEnd(null)} />
          </Card>
        ) : (
          <Card style={{ gap: 10 }}>
            <T variant="label">START A SESSION</T>
            <TextInput value={task} onChangeText={setTask} placeholder="What will you work on?" placeholderTextColor={colors.muted} style={s.input} maxLength={80} />
            {open.length ? <View style={s.chips}>{open.map((o) => <Chip key={o.id} label={String(o.title).slice(0, 28)} onPress={() => setTask(String(o.title))} />)}</View> : null}
            <View style={s.chips}>
              {PRESETS.map((p) => <Chip key={p.key} label={p.label} selected={kind === p.key} onPress={() => setKind(p.key)} />)}
              <Chip label="Custom" selected={kind === 'custom'} onPress={() => setKind('custom')} />
            </View>
            {kind === 'custom' ? <TextInput value={custom} onChangeText={setCustom} keyboardType="numeric" placeholder="Minutes (1–180)" placeholderTextColor={colors.muted} style={s.input} maxLength={3} /> : null}
            <Button label={`▶ Start ${planMin} minutes`} onPress={start} />
            {hint ? <T variant="caption">💡 {hint}</T> : null}
          </Card>
        )}

        {!active ? (
          <Card tone="honey" style={{ gap: 8 }}>
            <T variant="label">WHY AM I STUCK?</T>
            <T variant="caption">Pick the honest reason. You get one small way to start.</T>
            <View style={s.chips}>
              {STUCK.map((x) => <Chip key={x.key} label={x.label.en} selected={stuck === x.key} onPress={() => setStuck(x.key)} />)}
            </View>
            {stuck ? (
              <>
                <T variant="body">{STUCK.find((x) => x.key === stuck)!.fix.en}</T>
                <Button
                  kind="gold"
                  label="▶ Just start for 2 minutes"
                  onPress={() => {
                    dispatch({ type: 'col/put', table: 'journal_entries', row: stuckRow(uid(), today, stuck, task) });
                    setKind('starter');
                    setStuck(null);
                  }}
                />
              </>
            ) : null}
            {(() => {
              const w = stuckWeek(state.collections, today);
              const top = (Object.entries(w) as [StuckKey, number][]).sort((a, b) => b[1] - a[1])[0];
              return top ? <T variant="caption">This week you got stuck most because: {STUCK.find((x) => x.key === top[0])!.label.en.toLowerCase()} ({top[1]}×)</T> : null;
            })()}
          </Card>
        ) : null}

        <Card style={{ gap: 6 }}>
          <T variant="label">LAST 7 DAYS</T>
          <T variant="body">{week.sessions} sessions · {week.minutes} focused min · {week.interruptions} interruptions</T>
          <T variant="caption">{week.completedPct === null ? 'Answer "Did you complete what you planned?" after sessions to see your completion rate.' : `Completed what you planned: ${week.completedPct}% (${week.answered} answered)`}</T>
          {todays.length ? <T variant="caption">Today: {todays.map((x) => `${focusedMin(x)}m ${x.outcome ?? '?'}`).join(' · ')}</T> : null}
        </Card>

        <SectionTitle title="Distraction log" />
        <Card style={{ gap: 8 }}>
          <T variant="caption">Log time you lost to distractions. This is manual: the app cannot see other apps without special phone permissions.</T>
          <View style={s.chips}>{DIST_KINDS.map((k) => <Chip key={k.key} label={k.label} selected={dist.kind === k.key} onPress={() => setDist({ ...dist, kind: k.key })} />)}</View>
          <View style={s.row}>
            <TextInput value={dist.min} onChangeText={(v) => setDist({ ...dist, min: v.replace(/\D/g, '') })} keyboardType="numeric" placeholder="Minutes" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={3} />
            <Button compact kind="soft" label="Log" disabled={!dist.min} onPress={() => { dispatch({ type: 'col/put', table: 'journal_entries', row: distractionRow(uid(), dist.kind, Number(dist.min), today) }); setDist({ ...dist, min: '' }); }} />
          </View>
          <T variant="body">Today: {distractionsOf(state.collections).filter((d) => d.date === today).reduce((a, d) => a + d.minutes, 0)} min · 7-day average {dw.avg === null ? 'not logged yet' : `${dw.avg} min (${dw.loggedDays} days logged)`}</T>
          <View style={s.bars}>{dw.per.map((p) => <View key={p.date} style={{ alignItems: 'center', flex: 1 }}><View style={[s.bar, { height: Math.max(3, Math.min(60, p.minutes / 3)), backgroundColor: p.logged ? colors.firm : colors.hairline }]} /><T variant="caption">{p.date.slice(8)}</T></View>)}</View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: space(6), gap: space(1.5), maxWidth: 640, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1), flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.5), color: colors.ink, backgroundColor: colors.surface },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 80 },
  bar: { width: 14, borderRadius: 4 },
});
