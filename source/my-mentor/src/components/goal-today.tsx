// On Home: "Closer to my goals today?" One row per focus goal with its %, the three one-tap answers, the next action,
// and the gentle never-miss-twice line when it applies. Short on purpose: the full log lives on the Goals tab.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CloserButtons, WhyChips } from '@/components/goal-closer';
import { Button, Card, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { type Closer, isShrunk, logOn, shrinkPatch } from '@/lib/goal-log';
import { completeAction, goalLogRow, goalTodayList, logForActionDone, todayGoals } from '@/lib/goal-studio';
import { goalsOf } from '@/lib/goals';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { useStore } from '@/lib/store';
import { useMeasures } from '@/lib/use-measures';
import { colors, fonts } from '@/theme/tokens';

export function GoalToday() {
  const { state, dispatch } = useStore();
  const cols = state.collections;
  const lang = configOf(cols).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const one = lang === 'hi' ? 'hi' : 'en';
  const O = (l: { en: string; hi: string }) => l[one]; // one language where space is tight
  const today = dateKey();
  const m = useMeasures();
  const items = goalTodayList(cols, today, m);
  const goals = Object.fromEntries(todayGoals(cols, m).map((g) => [g.id, g]));
  const put = (table: 'goals' | 'journal_entries', row: Record<string, unknown> & { id: string }) => dispatch({ type: 'col/put', table, row });
  const pick = (id: string, c: Closer) => {
    const prev = logOn(cols, id, today);
    put('journal_entries', goalLogRow(id, today, c, c === 'no' && prev?.why ? { why: prev.why } : undefined));
  };

  if (goalsOf(cols).filter((g) => g.status === 'active').length === 0)
    return (
      <Card tone="honey" style={{ gap: 8 }}>
        <T variant="label" style={{ color: colors.accentText }}>GOALS</T>
        <T variant="h2">{L({ en: 'No goal yet. Pick one for this month.', hi: 'अभी कोई लक्ष्य नहीं। इस महीने का एक चुनो।' })}</T>
        <Button kind="gold" label={L({ en: 'Set my first goal (2 minutes)', hi: 'मेरा पहला लक्ष्य (2 मिनट)' })} onPress={() => router.push('/goals' as never)} />
      </Card>
    );

  return (
    <Card style={{ gap: 10, paddingVertical: 14 }}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/goals' as never)} style={s.head}>
        <Text style={s.label}>{O({ en: 'CLOSER TO MY GOALS TODAY?', hi: 'आज लक्ष्य के करीब पहुँचे?' })}</Text>
        <Text style={s.link}>{O({ en: 'Goals ›', hi: 'लक्ष्य ›' })}</Text>
      </Pressable>
      {items.map((it) => {
        const g = goals[it.id];
        const prev = logOn(cols, it.id, today);
        return (
          <View key={it.id} style={{ gap: 6 }}>
            <View style={s.titleRow}>
              <Text style={s.title} numberOfLines={1}>{it.emoji ?? '🎯'} {it.title}</Text>
              <Text style={s.meta}>{it.pct !== null ? `${it.pct}% · ` : ''}{O({ en: `${it.movedThisWeek} days this week`, hi: `इस हफ़्ते ${it.movedThisWeek} दिन` })}</Text>
            </View>
            <CloserButtons value={it.closer} lang={one} onPick={(c) => pick(it.id, c)} />
            {it.closer === 'no' && !prev?.why ? <WhyChips lang={one} onPick={(w) => put('journal_entries', goalLogRow(it.id, today, 'no', { why: w }))} /> : null}
            {it.nextAction && g ? (
              <View style={s.titleRow}>
                <Text style={s.action} numberOfLines={2}>→ {it.nextAction}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Next action done" hitSlop={8} style={s.done} onPress={() => {
                  tap('success');
                  const row = logForActionDone(cols, g, today);
                  if (row) put('journal_entries', row);
                  put('goals', completeAction(g) as { id: string });
                }}>
                  <Text style={s.doneText}>✓</Text>
                </Pressable>
              </View>
            ) : null}
            {it.nudge ? (
              <View style={{ gap: 6 }}>
                <Text style={s.nudge}>{L(it.nudge)}</Text>
                {g && !isShrunk(g) ? <Button compact kind="soft" label={O({ en: 'Make the next step 2 minutes', hi: 'अगला कदम 2 मिनट का करो' })} onPress={() => put('goals', shrinkPatch(g, one))} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: colors.muted, letterSpacing: 0.3 },
  link: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: colors.primaryText },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14.5, color: colors.ink },
  meta: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  action: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.ink, lineHeight: 18 },
  done: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: colors.primaryText, fontFamily: fonts.bodyBold, fontSize: 14 },
  nudge: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.accentText, lineHeight: 17 },
});
