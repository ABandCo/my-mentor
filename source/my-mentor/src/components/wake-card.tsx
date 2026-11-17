// Wake-up check-in on Today. It never records a time by itself: the person confirms ("I'm awake" = now) or tells us the
// real time. Opening the app late shows the question "When did you actually wake up?", not an accusation.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chip, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { useStore } from '@/lib/store';
import {
  ASK_ACTUAL, MAX_SNOOZES, REASONS, clockOf, confirmManualRow, confirmNowRow, delayMin, isConfirmed, snoozeRow, timeChoices, trendLine, validActual, wakeRecord, wakeResponse, wakeState, wakeWeek, ON_TIME_GRACE,
} from '@/lib/wake';
import { colors, radius, space } from '@/theme/tokens';

const SLEEP_CHIPS = [
  { label: '10 se pehle', v: '21:45' },
  { label: '10–11', v: '22:30' },
  { label: '11–12', v: '23:30' },
  { label: '12 ke baad', v: '00:30' },
];

export function WakeCard() {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const today = dateKey();
  const now = new Date();
  const target = state.profile.wake;
  const w = wakeRecord(state.collections, today, target);
  const st = wakeState(w, now);
  const [manual, setManual] = useState('');
  const [editing, setEditing] = useState(false);
  const put = (row: Record<string, unknown> & { id: string }) => dispatch({ type: 'col/put', table: 'journal_entries', row });
  const week = wakeWeek(state.collections, target, today);
  const trend = trendLine(week);

  const TimePicker = (
    <View style={{ gap: 8 }}>
      <View style={s.chips}>
        {timeChoices(target, now).map((t) => (
          <Chip key={t} label={t} onPress={() => { tap('success'); put(confirmManualRow(today, target, t, new Date())); setEditing(false); }} />
        ))}
      </View>
      <View style={s.row}>
        <TextInput value={manual} onChangeText={setManual} placeholder="HH:MM (24-hour), e.g. 06:20" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={5} keyboardType="numbers-and-punctuation" accessibilityLabel="Actual wake-up time" />
        <Button compact kind="soft" label="Save" disabled={!validActual(manual.length === 4 ? `0${manual}` : manual, now)} onPress={() => { put(confirmManualRow(today, target, manual.length === 4 ? `0${manual}` : manual, new Date())); setManual(''); setEditing(false); }} />
      </View>
      <T variant="caption">Only you can set this. Opening the app is never counted as waking up.</T>
    </View>
  );

  if (isConfirmed(w) && !editing) {
    const d = delayMin(w) ?? 0;
    const resp = wakeResponse(w);
    return (
      <Card tone={d <= ON_TIME_GRACE ? 'sage' : 'sand'} style={{ gap: 8 }}>
        <View style={s.between}>
          <T variant="label">WAKE-UP · TARGET {target}</T>
          <Button compact kind="ghost" label="Change" onPress={() => setEditing(true)} />
        </View>
        {resp ? <T variant="body">{say(resp, lang)}</T> : null}
        {d > ON_TIME_GRACE && !w.reason ? (
          <View style={s.chips}>
            {REASONS.map((r) => <Chip key={r.key} label={say(r.label, lang === 'both' ? 'en' : lang)} onPress={() => put({ id: `wake:${today}`, reason: r.key })} />)}
          </View>
        ) : null}
        {!w.sleptAt ? (
          <View style={{ gap: 6 }}>
            <T variant="caption">Kal raat kab soye?</T>
            <View style={s.chips}>{SLEEP_CHIPS.map((c) => <Chip key={c.v} label={c.label} onPress={() => put({ id: `wake:${today}`, sleptAt: c.v })} />)}</View>
          </View>
        ) : null}
        {trend ? <T variant="caption" style={{ color: week.trend === 'later' ? colors.firmText : colors.success }}>{say(trend, lang)}</T> : null}
        <T variant="caption">Last 7 days: {week.onTime} on time · {week.late} late · {week.unconfirmed} not recorded</T>
      </Card>
    );
  }

  if (st === 'before_target' && !editing) {
    return (
      <Card style={{ gap: 8 }}>
        <T variant="label">WAKE-UP · TARGET {target}</T>
        <T variant="body">Up before your target? Confirm it.</T>
        <View style={s.row}>
          <Button compact kind="gold" label="☀ I'm awake" onPress={() => { tap('success'); put(confirmNowRow(today, target, new Date(), 'app')); }} />
          <Button compact kind="ghost" label="I woke up earlier" onPress={() => setEditing(true)} />
        </View>
      </Card>
    );
  }

  return (
    <Card tone="honey" style={{ gap: 10 }}>
      <T variant="label" style={{ color: colors.accentText }}>WAKE-UP · TARGET {target}{st === 'snoozed' && w.snoozedUntil ? ` · SNOOZED TILL ${clockOf(new Date(w.snoozedUntil))}` : ''}</T>
      <T variant="h2">{say(ASK_ACTUAL, lang)}</T>
      <View style={s.row}>
        <Button compact kind="gold" label="☀ Just now" onPress={() => { tap('success'); put(confirmNowRow(today, target, new Date(), 'app')); setEditing(false); }} />
        {w.snoozes < MAX_SNOOZES && st !== 'snoozed' ? (
          <>
            <Button compact kind="soft" label="Snooze 10" onPress={() => { const r = snoozeRow(w, 10, new Date()); if (r) put(r); }} />
            <Button compact kind="soft" label="Snooze 20" onPress={() => { const r = snoozeRow(w, 20, new Date()); if (r) put(r); }} />
          </>
        ) : null}
      </View>
      <T variant="caption">Or pick the real time (earlier or later than your target):</T>
      {TimePicker}
      {w.snoozes > 0 ? <T variant="caption">Snoozed {w.snoozes} of {MAX_SNOOZES} times today.</T> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1), flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.5), color: colors.ink, backgroundColor: colors.surface },
});
