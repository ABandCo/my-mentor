// Goal Studio: the dedicated Goals section. A few focus goals (max 3), each with a number, a deadline, a reason, an if-then plan
// and ONE next action that appears on Today. Goals fed by real records (billing, focus, posts, habits) update themselves.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GoalWizard } from '@/components/goal-wizard';
import { HabitPacks } from '@/components/habit-packs';
import { Pill, ProgressBar, ScreenHeader } from '@/components/kit';
import { Button, Card, EmptyState, SectionTitle, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import {
  MAX_FOCUS_GOALS, type StudioGoal, completeAction, isAuto, nextMilestone, reviewDue, reviewRow, withAuto,
} from '@/lib/goal-studio';
import { AREAS, daysLeft, goalsOf, paceOf } from '@/lib/goals';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { weekKey } from '@/lib/pipeline';
import { uid, useStore } from '@/lib/store';
import { cfgOf, dayTotal, loggedOn, mentorLine, weekOf } from '@/lib/screen-time';
import { useMeasures } from '@/lib/use-measures';
import { colors, fonts, radius, space } from '@/theme/tokens';

const PACE: Record<string, { label: string; tone: 'sage' | 'gold' | 'firm' | 'sand' }> = {
  done: { label: 'Done', tone: 'sage' }, on_track: { label: 'On track', tone: 'sage' }, behind: { label: 'Behind pace', tone: 'gold' }, overdue: { label: 'Overdue', tone: 'firm' }, no_dates: { label: 'No date', tone: 'sand' },
};

export default function Goals() {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const today = dateKey();
  const m = useMeasures();
  const all = withAuto(goalsOf(state.collections) as StudioGoal[], m);
  const active = all.filter((g) => g.status === 'active');
  const focus = active.filter((g) => g.focus).slice(0, MAX_FOCUS_GOALS);
  const others = active.filter((g) => !focus.includes(g));
  const done = all.filter((g) => g.status === 'done');
  const [wizard, setWizard] = useState(false);
  const [nextText, setNextText] = useState<Record<string, string>>({});
  const [rev, setRev] = useState({ wins: '', blocked: '', next: '' });
  const due = reviewDue(state.collections, active.length, today);
  const st = cfgOf(state.collections);
  const scrToday = dayTotal(state.collections, today);
  const scrLogged = loggedOn(state.collections, today);
  const week = weekOf(state.collections, st.limit, today);
  const put = (table: 'goals' | 'planner_items' | 'journal_entries', row: Record<string, unknown> & { id: string }) => dispatch({ type: 'col/put', table, row });

  const goalCard = (g: StudioGoal, isFocus: boolean) => {
    const pace = paceOf(g, active.length ? active : all, today);
    const a = AREAS.find((x) => x.key === g.area);
    const dl = daysLeft(g, today);
    const ms = nextMilestone(g);
    return (
      <Card key={g.id} style={{ gap: 8 }}>
        <T variant="title">{a?.emoji ?? '🎯'} {g.title}</T>
        <View style={s.row}>
          <View style={{ flex: 1 }}><ProgressBar value={pace.progress} color={pace.pace === 'behind' || pace.pace === 'overdue' ? colors.attention : colors.primary} height={10} /></View>
          <T variant="caption">{Math.round(pace.progress * 100)}%</T>
        </View>
        <View style={s.wrap}>
          <Pill label={PACE[pace.pace].label} tone={PACE[pace.pace].tone} />
          {g.target ? <Pill label={`${g.current ?? 0}/${g.target}${g.unit ? ' ' + g.unit : ''}`} tone="sky" /> : null}
          {dl !== null ? <Pill label={dl >= 0 ? `${dl} days left` : `${-dl} days over`} tone={dl < 0 ? 'firm' : 'sand'} /> : null}
          {isAuto(g) ? <Pill label="fills itself" tone="sage" icon="sparkles-outline" /> : null}
        </View>
        {ms ? <T variant="caption" style={{ color: colors.success }}>🏁 {L(ms)}</T> : null}
        {g.why ? <T variant="caption">Why: {g.why}</T> : null}
        {g.ifThen ? <T variant="caption">🔗 {g.ifThen}</T> : null}
        {g.nextAction ? (
          <View style={{ gap: 6 }}>
            <T variant="label">NEXT ACTION</T>
            <T variant="body">{g.nextAction}</T>
            <Button compact kind="gold" label="Done ✓" onPress={() => { tap('success'); put('goals', completeAction(g) as { id: string }); }} />
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <T variant="caption">{L({ en: 'No next action. What is the one step for this week?', hi: 'अगला कदम तय नहीं। इस हफ़्ते का एक कदम क्या है?' })}</T>
            <View style={s.row}>
              <TextInput value={nextText[g.id] ?? ''} onChangeText={(v) => setNextText({ ...nextText, [g.id]: v })} placeholder="One step, under 30 minutes" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={120} />
              <Button compact kind="soft" label="Set" disabled={!(nextText[g.id] ?? '').trim()} onPress={() => { const t = (nextText[g.id] ?? '').trim(); put('goals', { id: g.id, nextAction: t }); put('planner_items', { id: uid(), title: t, date: today, priority: 'high', durationMin: 30, done: false, goalId: g.id }); setNextText({ ...nextText, [g.id]: '' }); }} />
            </View>
          </View>
        )}
        <View style={s.wrap}>
          {!isFocus ? <Button compact kind="soft" label="Make it a focus goal" disabled={focus.length >= MAX_FOCUS_GOALS} onPress={() => put('goals', { id: g.id, focus: true })} /> : <Button compact kind="ghost" label="Not a focus goal" onPress={() => put('goals', { id: g.id, focus: false })} />}
          <Button compact kind="ghost" label="Mark complete" onPress={() => put('goals', { id: g.id, status: 'done' })} />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Goals" hi="लक्ष्य" />
        <T variant="caption">{L({ en: `Up to ${MAX_FOCUS_GOALS} focus goals. Each has a number, a deadline, a reason, a plan for the obstacle and one next action.`, hi: `ज़्यादा से ज़्यादा ${MAX_FOCUS_GOALS} फ़ोकस लक्ष्य। हर एक में एक संख्या, समय-सीमा, कारण, रुकावट की योजना और एक अगला कदम।` })}</T>

        <Button kind="gold" label="＋ New goal (guided)" onPress={() => setWizard(true)} />

        {focus.length === 0 && active.length === 0 ? (
          <EmptyState emoji="🎯" title="No goals yet" body="Start from a ready idea: ₹10 lakh billing, 12 posts, gym 12 times, sleep by 11. You can change everything." action={<Button label="Start my first goal" onPress={() => setWizard(true)} />} />
        ) : null}

        {focus.map((g) => goalCard(g, true))}

        {due ? (
          <Card tone="honey" style={{ gap: 8 }}>
            <T variant="label" style={{ color: colors.accentText }}>WEEKLY REVIEW · 3 MINUTES</T>
            <T variant="caption">What worked, what blocked you, and the one thing for next week. This keeps goals alive.</T>
            <TextInput value={rev.wins} onChangeText={(v) => setRev({ ...rev, wins: v })} placeholder="What worked this week?" placeholderTextColor={colors.muted} style={s.input} maxLength={200} />
            <TextInput value={rev.blocked} onChangeText={(v) => setRev({ ...rev, blocked: v })} placeholder="What got in the way?" placeholderTextColor={colors.muted} style={s.input} maxLength={200} />
            <TextInput value={rev.next} onChangeText={(v) => setRev({ ...rev, next: v })} placeholder="The one thing for next week" placeholderTextColor={colors.muted} style={s.input} maxLength={200} />
            <Button kind="gold" label="Save review" disabled={!rev.wins.trim() && !rev.blocked.trim() && !rev.next.trim()} onPress={() => {
              const wk = weekKey(today);
              put('journal_entries', reviewRow(wk, rev, new Date()));
              if (rev.next.trim()) put('planner_items', { id: uid(), title: rev.next.trim().slice(0, 120), date: today, priority: 'high', durationMin: 30, done: false });
              setRev({ wins: '', blocked: '', next: '' });
            }} />
          </Card>
        ) : null}

        <HabitPacks />

        <Card style={{ gap: 6 }}>
          <T variant="label">TIME MENTOR · SCREEN TIME</T>
          <T variant="body">{L(mentorLine(scrLogged ? scrToday : null, st.limit, week))}</T>
          <Button compact kind="soft" label="Open Time Mentor" onPress={() => router.push('/time-mentor' as never)} />
        </Card>

        {others.length ? <SectionTitle title="Other active goals" /> : null}
        {others.map((g) => goalCard(g, false))}

        {done.length ? <SectionTitle title={`Completed (${done.length})`} /> : null}
        {done.slice(0, 5).map((g) => <T key={g.id} variant="caption">✓ {g.title}</T>)}

        <Button kind="ghost" label="Full goal tree (year → week, sub-goals, Krishna's breakdown)" onPress={() => router.push('/goal-tree' as never)} />
        <T variant="caption">{L({ en: 'Why this design: specific, hard goals with feedback beat "do your best" (Locke & Latham); planning for the obstacle beats positive thinking alone (Oettingen; Gollwitzer).', hi: 'यह डिज़ाइन क्यों: फ़ीडबैक वाले ठोस, कठिन लक्ष्य "अपना सर्वश्रेष्ठ करो" से बेहतर हैं (Locke & Latham); रुकावट की योजना सिर्फ़ सकारात्मक सोच से बेहतर है (Oettingen; Gollwitzer)।' })}</T>
      </ScrollView>
      <GoalWizard visible={wizard} onClose={() => setWizard(false)} focusCount={focus.length} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: 140, gap: space(1.5), maxWidth: 640, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 44, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.hairline, paddingHorizontal: space(1.5), fontFamily: fonts.body, fontSize: 15, color: colors.ink },
});
