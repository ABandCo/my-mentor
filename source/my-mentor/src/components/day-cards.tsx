// Home feed bookends. Morning: the line of the day, "what we're building", and a 60-second Start my day list that ticks
// itself from real actions. Evening (from 17:00): shutdown (done, what moves, tomorrow's One Thing) and 3 good things.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, T, tap } from '@/components/ui';
import { configOf, waterOn, waterRow } from '@/lib/discipline';
import { DEFAULT_MISSION, addDays, goodOf, goodRow, missionOf, missionRow, quoteFor, shutdownOf, shutdownOpen, shutdownRow, startDone, startSteps } from '@/lib/day-flow';
import { closerOn } from '@/lib/goal-log';
import { goalsOf } from '@/lib/goals';
import { dateKey, istHour } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

export function MorningCard() {
  const { state, dispatch } = useStore();
  const cols = state.collections;
  const lang = configOf(cols).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const today = dateKey();
  const q = quoteFor(today);
  const mission = missionOf(cols);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const logs = state.habitLogs[today] ?? {};
  const activeGoals = goalsOf(cols).filter((g) => g.status === 'active');
  const steps = startSteps({
    moodSet: !!state.mood[today],
    oneThingSet: !!state.oneThing[today],
    waterDone: waterOn(cols, today) > 0,
    habitDone: Object.values(logs).some((v) => v === 'done'),
    goalTouched: activeGoals.length > 0 && activeGoals.some((g) => closerOn(cols, g.id, today) !== null),
  });
  const done = startDone(steps);
  const all = done === steps.length;

  const saveMission = () => {
    if (!draft.trim()) return;
    dispatch({ type: 'col/put', table: 'journal_entries', row: missionRow(draft) });
    setEditing(false);
  };
  const doStep = (key: string) => {
    tap();
    if (key === 'waterDone') dispatch({ type: 'col/put', table: 'journal_entries', row: waterRow(today, waterOn(cols, today) + 1) });
    else if (key === 'habitDone') router.push('/habits' as never);
    else if (key === 'goalTouched') router.push('/goals' as never);
    // mood and One Thing live just below this card on Home
  };

  return (
    <Card tone="honey" style={{ gap: space(1.25) }}>
      <T variant="label" style={{ color: colors.accentText }}>{L({ en: 'THOUGHT FOR TODAY', hi: 'आज का विचार' })}</T>
      <T variant="h2">{L(q)}</T>

      <View style={s.mission}>
        <T variant="label">{L({ en: "WHAT WE'RE BUILDING", hi: 'हम क्या बना रहे हैं' })}</T>
        {editing ? (
          <View style={{ gap: 6 }}>
            <TextInput value={draft} onChangeText={setDraft} placeholder={DEFAULT_MISSION} placeholderTextColor={colors.muted} style={s.input} maxLength={160} multiline />
            <View style={s.row}>
              <Button compact kind="primary" label="Save" disabled={!draft.trim()} onPress={saveMission} />
              <Button compact kind="ghost" label="Cancel" onPress={() => setEditing(false)} />
            </View>
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Edit what we are building" onPress={() => { setDraft(mission ?? ''); setEditing(true); }}>
            <T variant="body">{mission ?? L({ en: 'Tap to write it in one line. You will see it every morning.', hi: 'एक लाइन में लिखने के लिए टैप करो। हर सुबह दिखेगी।' })}</T>
          </Pressable>
        )}
      </View>

      <View style={{ gap: 4 }}>
        <T variant="label">{all ? L({ en: 'DAY STARTED ✓', hi: 'दिन शुरू ✓' }) : `${L({ en: 'START MY DAY', hi: 'दिन शुरू करो' })} · ${done}/${steps.length}`}</T>
        {all ? null : steps.map((st) => (
          <Pressable key={st.key} accessibilityRole="button" accessibilityState={{ checked: st.done }} disabled={st.done || st.key === 'moodSet' || st.key === 'oneThingSet'} onPress={() => doStep(st.key)} style={s.step}>
            <T variant="body" style={st.done ? { color: colors.muted, textDecorationLine: 'line-through' } : undefined}>{st.done ? '✓' : '○'}  {L(st.label)}</T>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

export function ShutdownCard() {
  const { state, dispatch } = useStore();
  const cols = state.collections;
  const lang = configOf(cols).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const today = dateKey();
  const tomorrow = addDays(today, 1);
  const saved = shutdownOf(cols, today);
  const good = goodOf(cols, today);
  const one = state.oneThing[today];
  const [done, setDone] = useState(one?.done ? one.text : '');
  const [moved, setMoved] = useState(one && !one.done ? one.text : '');
  const [next, setNext] = useState(state.oneThing[tomorrow]?.text ?? '');
  const [g, setG] = useState<string[]>(good.length ? [...good, '', '', ''].slice(0, 3) : ['', '', '']);
  const [edit, setEdit] = useState(false);

  if (!shutdownOpen(istHour())) return null;

  if (saved && !edit) {
    return (
      <Card style={{ gap: 6 }}>
        <T variant="label">{L({ en: '🌙 DAY CLOSED', hi: '🌙 दिन पूरा' })}</T>
        {saved.tomorrow ? <T variant="body">{L({ en: "Tomorrow's One Thing:", hi: 'कल का एक काम:' })} {saved.tomorrow}</T> : null}
        {good.length ? <T variant="caption">✨ {good.join(' · ')}</T> : null}
        <Button compact kind="ghost" label={L({ en: 'Edit', hi: 'बदलो' })} onPress={() => setEdit(true)} />
      </Card>
    );
  }

  const save = () => {
    tap('success');
    dispatch({ type: 'col/put', table: 'journal_entries', row: shutdownRow({ date: today, done, moved, tomorrow: next }) });
    if (g.some((x) => x.trim())) dispatch({ type: 'col/put', table: 'journal_entries', row: goodRow(today, g) });
    if (next.trim() && next.trim() !== state.oneThing[tomorrow]?.text) dispatch({ type: 'setOneThing', date: tomorrow, text: next.trim() });
    setEdit(false);
  };

  return (
    <Card tone="sand" style={{ gap: space(1) }}>
      <T variant="label">{L({ en: '🌙 CLOSE THE DAY · 2 MINUTES', hi: '🌙 दिन बंद करो · 2 मिनट' })}</T>
      <TextInput value={done} onChangeText={setDone} placeholder={L({ en: 'What got done today?', hi: 'आज क्या पूरा हुआ?' })} placeholderTextColor={colors.muted} style={s.input} />
      <TextInput value={moved} onChangeText={setMoved} placeholder={L({ en: 'What moves to tomorrow?', hi: 'कल पर क्या जाएगा?' })} placeholderTextColor={colors.muted} style={s.input} />
      <TextInput value={next} onChangeText={setNext} placeholder={L({ en: "Tomorrow's One Thing", hi: 'कल का एक काम' })} placeholderTextColor={colors.muted} style={s.input} maxLength={120} />
      <T variant="label">{L({ en: '3 GOOD THINGS TODAY', hi: 'आज की 3 अच्छी बातें' })}</T>
      {g.map((x, i) => (
        <TextInput key={i} value={x} onChangeText={(v) => setG(g.map((y, j) => (j === i ? v : y)))} placeholder={`${i + 1}.`} placeholderTextColor={colors.muted} style={s.input} maxLength={120} />
      ))}
      <Button kind="primary" label={L({ en: 'Close the day', hi: 'दिन बंद करो' })} disabled={!next.trim() && !g.some((x) => x.trim())} onPress={save} />
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  mission: { gap: 4, padding: space(1.25), borderRadius: radius.sm, backgroundColor: colors.surface },
  step: { paddingVertical: 3 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.25), color: colors.ink, backgroundColor: colors.surface },
});
