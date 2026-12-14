// New-goal wizard. Short steps: what (specific, with a number), why and who I am becoming (identity), a pre-mortem plus the obstacle
// and an if-then plan (Klein; WOOP; Gollwitzer), the first action with an optional weekly lead measure (4DX) and tiny habit, then check.
// It refuses vague goals because vague goals do not get done.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Sheet } from '@/components/kit';
import { Button, Chip, T } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { premortemPlan } from '@/lib/goal-log';
import { OBSTACLES, TEMPLATES, buildGoal, type Source, type Template } from '@/lib/goal-studio';
import { AREAS, HORIZONS, type Horizon } from '@/lib/goals';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

export function GoalWizard({ visible, onClose, focusCount }: { visible: boolean; onClose: () => void; focusCount: number }) {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const P = (l: { en: string; hi: string }) => say(l, lang === 'both' ? 'en' : lang); // stored text: one language
  const one = lang === 'hi' ? 'hi' : 'en';
  const today = dateKey();
  const [step, setStep] = useState(0);
  const [tpl, setTpl] = useState<Template | null>(null);
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('practice');
  const [horizon, setHorizon] = useState<Horizon>('month');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [source, setSource] = useState<Source>('manual');
  const [why, setWhy] = useState('');
  const [obstacle, setObstacle] = useState('phone');
  const [ifThen, setIfThen] = useState('');
  const [action, setAction] = useState('');
  const [when, setWhen] = useState<'today' | 'tomorrow'>('today');
  const [addHabit, setAddHabit] = useState(true);
  const [identity, setIdentity] = useState('');
  const [premortem, setPremortem] = useState('');
  const [leadAction, setLeadAction] = useState('');
  const [leadPerWeek, setLeadPerWeek] = useState('');
  const [err, setErr] = useState<string>();

  useEffect(() => {
    if (visible) { setStep(0); setTpl(null); setTitle(''); setTarget(''); setUnit(''); setSource('manual'); setWhy(''); setIfThen(''); setAction(''); setErr(undefined); setAddHabit(true); setIdentity(''); setPremortem(''); setLeadAction(''); setLeadPerWeek(''); }
  }, [visible]);

  const ob = OBSTACLES.find((o) => o.key === obstacle) ?? OBSTACLES[0];
  const planFor = (key: string) => {
    const o = OBSTACLES.find((x) => x.key === key) ?? OBSTACLES[0];
    return lang === 'hi' ? `अगर ${P(o.label)} आड़े आए, तो मैं ${P(o.plan)}।` : `If "${P(o.label).toLowerCase()}" gets in the way, then I will ${P(o.plan)}.`;
  };
  const pick = (t: Template) => {
    setTpl(t); setTitle(P(t.title)); setArea(t.area); setHorizon(t.horizon); setTarget(t.target ? String(t.target) : ''); setUnit(t.unit ?? ''); setSource(t.source ?? 'manual');
    setWhy(P(t.why)); setObstacle(t.obstacle); setIfThen(planFor(t.obstacle)); setAction(P(t.firstAction)); setStep(1);
  };
  const own = () => { setTpl(null); setStep(1); setIfThen(planFor('phone')); };

  const save = () => {
    const tomorrow = new Date(new Date(`${today}T12:00:00+05:30`).getTime() + 86400000).toISOString().slice(0, 10);
    const r = buildGoal({
      today, title, area, horizon, target: Number(target) > 0 ? Number(target) : undefined, unit, source, why, obstacle, ifThen, firstAction: action,
      firstActionDay: when === 'today' ? today : tomorrow, identity, premortem, leadAction, leadPerWeek: Number(leadPerWeek) > 0 ? Number(leadPerWeek) : undefined, habit: addHabit ? (tpl?.habit ?? null) : null, id: uid(), actionId: uid(), habitId: uid(), focusCount,
    });
    if (!r.ok) return setErr(r.error);
    dispatch({ type: 'col/put', table: 'goals', row: r.goal as { id: string } });
    if (r.plannerItem) dispatch({ type: 'col/put', table: 'planner_items', row: r.plannerItem as { id: string } });
    if (r.habit) {
      dispatch({ type: 'addHabit', habit: r.habit.habit });
      dispatch({ type: 'col/put', table: 'habit_meta', row: r.habit.meta as { id: string } });
    }
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={step === 0 ? 'New goal: start from an idea' : `New goal · step ${step} of 5`}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: space(1.5), paddingBottom: space(2) }}>
        {step === 0 ? (
          <>
            <T variant="caption">Pick a ready idea (you can change everything) or write your own.</T>
            <View style={s.wrap}>{TEMPLATES.map((t) => <Chip key={t.key} label={`${t.emoji} ${P(t.title)}`} onPress={() => pick(t)} />)}</View>
            <Button kind="soft" label="Write my own goal" onPress={own} />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <T variant="label">1 · WHAT, WITH A NUMBER</T>
            <TextInput value={title} onChangeText={setTitle} placeholder="e.g. Bill ₹10 lakh this month" placeholderTextColor={colors.muted} style={s.input} maxLength={100} />
            <View style={s.wrap}>{AREAS.map((a) => <Chip key={a.key} label={`${a.emoji} ${a.label}`} selected={area === a.key} onPress={() => setArea(a.key)} />)}</View>
            <View style={s.wrap}>{HORIZONS.map((h) => <Chip key={h} label={h} selected={horizon === h} onPress={() => setHorizon(h)} />)}</View>
            <View style={s.row}>
              <TextInput value={target} onChangeText={(v) => setTarget(v.replace(/[^0-9.]/g, ''))} placeholder="Target number" keyboardType="numeric" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} />
              <TextInput value={unit} onChangeText={setUnit} placeholder="Unit" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={16} />
            </View>
            {source !== 'manual' ? <T variant="caption">✓ This goal fills itself from your own records (billing, focus, posts or a habit).</T> : <T variant="caption">Specific, measurable goals work better than "do my best".</T>}
            <Button label="Next" disabled={title.trim().length < 4} onPress={() => setStep(2)} />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <T variant="label">2 · WHY IT MATTERS, AND WHO YOU ARE BECOMING</T>
            <TextInput value={why} onChangeText={setWhy} placeholder="Why does this matter to you?" placeholderTextColor={colors.muted} style={s.input} maxLength={160} />
            <T variant="caption">Optional. Habits stick when they fit who you want to be (Atomic Habits).</T>
            <T variant="body">I am becoming someone who…</T>
            <TextInput value={identity} onChangeText={setIdentity} placeholder="e.g. shows up every day / keeps promises to myself" placeholderTextColor={colors.muted} style={s.input} maxLength={100} />
            <View style={s.row}><Button compact kind="ghost" label="Back" onPress={() => setStep(1)} /><Button compact label="Next" onPress={() => setStep(3)} /></View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <T variant="label">3 · PRE-MORTEM AND YOUR IF-THEN PLAN</T>
            <T variant="body">If this goal fails by the deadline, what will most likely be the reason?</T>
            <TextInput value={premortem} onChangeText={setPremortem} placeholder="e.g. Client work eats every evening (optional)" placeholderTextColor={colors.muted} style={s.input} maxLength={160} />
            <T variant="caption">The closest obstacle:</T>
            <View style={s.wrap}>{OBSTACLES.map((o) => <Chip key={o.key} label={P(o.label)} selected={obstacle === o.key} onPress={() => { setObstacle(o.key); setIfThen(premortem.trim() ? premortemPlan(premortem, P(o.plan), one) : planFor(o.key)); }} />)}</View>
            {premortem.trim() ? <Button compact kind="soft" label="Turn my answer into the if-then plan" onPress={() => setIfThen(premortemPlan(premortem, P(ob.plan), one))} /> : null}
            <T variant="caption">Your if-then plan (edit it):</T>
            <TextInput value={ifThen} onChangeText={setIfThen} placeholder={planFor(ob.key)} placeholderTextColor={colors.muted} style={[s.input, { minHeight: 72 }]} multiline maxLength={200} />
            <View style={s.row}><Button compact kind="ghost" label="Back" onPress={() => setStep(2)} /><Button compact label="Next" onPress={() => setStep(4)} /></View>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <T variant="label">4 · THE FIRST ACTION (under 30 minutes)</T>
            <TextInput value={action} onChangeText={setAction} placeholder="e.g. Pick 3 gym days and put them in the planner" placeholderTextColor={colors.muted} style={[s.input, { minHeight: 72 }]} multiline maxLength={120} />
            <View style={s.wrap}><Chip label="Today" selected={when === 'today'} onPress={() => setWhen('today')} /><Chip label="Tomorrow" selected={when === 'tomorrow'} onPress={() => setWhen('tomorrow')} /></View>
            {tpl?.habit ? <Chip label={`${addHabit ? '✓ ' : ''}Also add the tiny habit: ${tpl.habit.emoji} ${tpl.habit.name} (min: ${tpl.habit.min})`} selected={addHabit} onPress={() => setAddHabit(!addHabit)} /> : null}
            <T variant="caption">Optional lead measure: the key action you control, counted each week (e.g. 3 networking calls).</T>
            <View style={s.row}>
              <TextInput value={leadAction} onChangeText={setLeadAction} placeholder="Key action" placeholderTextColor={colors.muted} style={[s.input, { flex: 2 }]} maxLength={80} />
              <TextInput value={leadPerWeek} onChangeText={(v) => setLeadPerWeek(v.replace(/[^0-9]/g, ''))} placeholder="times/week" keyboardType="numeric" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={2} />
            </View>
            <View style={s.row}><Button compact kind="ghost" label="Back" onPress={() => setStep(3)} /><Button compact label="Next" onPress={() => setStep(5)} /></View>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <T variant="label">5 · CHECK AND START</T>
            <T variant="h2">{title}</T>
            <T variant="body">{target ? `Target: ${target}${unit ? ' ' + unit : ''} · ` : ''}by {horizon === 'week' ? '1 week' : horizon === 'month' ? '30 days' : horizon === 'quarter' ? '91 days' : '1 year'}</T>
            {why ? <T variant="caption">Why: {why}</T> : null}
            {identity.trim() ? <T variant="caption">I am becoming someone who {identity.trim()}</T> : null}
            {premortem.trim() ? <T variant="caption">Most likely reason it could fail: {premortem.trim()}</T> : null}
            {ifThen ? <T variant="caption">Plan: {ifThen}</T> : null}
            {action ? <T variant="caption">First action ({when}): {action}</T> : null}
            {Number(leadPerWeek) > 0 ? <T variant="caption">Lead measure: {leadAction.trim() || 'real steps'} × {leadPerWeek} a week</T> : null}
            <T variant="caption">Every day you will get one question: did I move closer today? One tap.</T>
            {focusCount >= 3 ? <T variant="caption" style={{ color: colors.firmText }}>You already have 3 focus goals. This one is saved but not a focus goal: finish one first for best results.</T> : null}
            {err ? <T variant="body" style={{ color: colors.firmText }}>{err}</T> : null}
            <View style={s.row}><Button compact kind="ghost" label="Back" onPress={() => setStep(4)} /><Button compact kind="gold" label="Create goal" onPress={save} /></View>
          </>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.hairline, paddingHorizontal: space(2), paddingVertical: 10, fontSize: 16, color: colors.ink },
});
