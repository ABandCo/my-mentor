// Goal Studio: the Goals tab. Up to 3 focus goals, each on a compact card so all fit on one phone screen:
// title, progress with pace, today's "Closer today?" log (one tap), the 4-week chain, the lead measure and ONE next action.
// Tap a card for the details (why it matters, identity, if-then, pre-mortem). Progress is shown only from what was recorded.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CloserButtons, GoalChain, WhyChips } from '@/components/goal-closer';
import { GoalWizard } from '@/components/goal-wizard';
import { HabitPacks } from '@/components/habit-packs';
import { IconButton, Pill, ProgressBar, ScreenHeader } from '@/components/kit';
import { Button, Card, EmptyState, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import {
  GOAL_SCIENCE, chainOf, cheer, daysEnding, goalWeek, isShrunk, leadLine, leadScore, logOn, movedThisWeek, nudgeFor, shrinkPatch, type Closer,
} from '@/lib/goal-log';
import {
  MAX_FOCUS_GOALS, type ReviewGoal, type StudioGoal, completeAction, detailsPatch, goalLogRow, isAuto, logForActionDone, nextMilestone, reviewDue, reviewRow, todayGoals, withAuto,
} from '@/lib/goal-studio';
import { AREAS, daysLeft, goalsOf, paceOf } from '@/lib/goals';
import { dateKey } from '@/lib/metrics';
import { type NudgeLang, say } from '@/lib/nudges';
import { weekKey } from '@/lib/pipeline';
import { uid, useStore } from '@/lib/store';
import { cfgOf, dayTotal, loggedOn, mentorLine, weekOf } from '@/lib/screen-time';
import { useMeasures } from '@/lib/use-measures';
import { colors, fonts, radius, space } from '@/theme/tokens';

const PACE: Record<string, { label: string; color: string }> = {
  done: { label: 'Done', color: colors.success }, on_track: { label: 'On track', color: colors.primaryText }, behind: { label: 'Behind pace', color: colors.accentText }, overdue: { label: 'Past deadline', color: colors.firmText }, no_dates: { label: 'No date', color: colors.muted },
};
type Lx = { en: string; hi: string };
type Put = (table: 'goals' | 'planner_items' | 'journal_entries', row: Record<string, unknown> & { id: string }) => void;

export default function Goals() {
  const { state, dispatch } = useStore();
  const cols = state.collections;
  const lang = configOf(cols).nudgeLang;
  const L = (l: Lx) => say(l, lang);
  const one: 'en' | 'hi' = lang === 'hi' ? 'hi' : 'en';
  const today = dateKey();
  const m = useMeasures();
  const all = withAuto(goalsOf(cols) as StudioGoal[], m);
  const active = all.filter((g) => g.status === 'active');
  const focus = active.filter((g) => g.focus).slice(0, MAX_FOCUS_GOALS);
  const others = active.filter((g) => !focus.includes(g));
  const done = all.filter((g) => g.status === 'done');
  const [wizard, setWizard] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (k: string) => setOpen({ ...open, [k]: !open[k] });
  const put: Put = (table, row) => dispatch({ type: 'col/put', table, row });
  const due = reviewDue(cols, active.length, today);
  const st = cfgOf(cols);
  const scrToday = dayTotal(cols, today);
  const week = weekOf(cols, st.limit, today);
  // With no focus goal flagged, the first active goals take the main spot (same rule as Home).
  const shown = focus.length ? focus : others.slice(0, MAX_FOCUS_GOALS);
  const rest = focus.length ? others : others.slice(MAX_FOCUS_GOALS);
  const movedToday = shown.filter((g) => { const c = logOn(cols, g.id, today)?.closer; return c === 'yes' || c === 'small'; }).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Goals" hi="लक्ष्य" right={<IconButton icon="add" label="New goal" tone="primary" onPress={() => setWizard(true)} />} />

        {active.length === 0 ? (
          <EmptyState emoji="🎯" title="No goals yet" body="Start from a ready idea: ₹10 lakh billing, 12 posts, gym 12 times, sleep by 11. You can change everything." action={<Button label="Start my first goal" onPress={() => setWizard(true)} />} />
        ) : (
          <Text style={s.lead}>{L({ en: `Today: ${movedToday} of ${shown.length} goals moved closer. One honest tap each.`, hi: `आज: ${shown.length} में से ${movedToday} लक्ष्य करीब पहुँचे। हर एक पर एक सच्चा टैप।` })}</Text>
        )}

        {shown.map((g) => <GoalCard key={g.id} g={g} isFocus={!!g.focus} canFocus={focus.length < MAX_FOCUS_GOALS} all={active} today={today} lang={lang} one={one} put={put} />)}

        {due || open.review ? (
          <WeeklyReview goals={todayGoals(cols, m)} today={today} lang={lang} put={put} onDone={() => setOpen({ ...open, review: false })} />
        ) : active.length ? (
          <Pressable accessibilityRole="button" onPress={() => toggle('review')}><Text style={s.link}>{L({ en: 'Do the weekly review now ›', hi: 'साप्ताहिक समीक्षा अभी करो ›' })}</Text></Pressable>
        ) : null}

        <Fold title={L({ en: '🔬 Goal science: why this works', hi: '🔬 लक्ष्य का विज्ञान: यह क्यों काम करता है' })} open={!!open.science} onToggle={() => toggle('science')}>
          {GOAL_SCIENCE.map((x) => (
            <View key={x.book} style={{ gap: 1 }}>
              <Text style={s.sciLine}>{L(x.line)}</Text>
              <Text style={s.sciBook}>{x.book}</Text>
            </View>
          ))}
        </Fold>

        {rest.length ? (
          <Fold title={`Other active goals (${rest.length})`} open={!!open.others} onToggle={() => toggle('others')}>
            {rest.map((g) => <GoalCard key={g.id} g={g} isFocus={false} canFocus={focus.length < MAX_FOCUS_GOALS} all={active} today={today} lang={lang} one={one} put={put} />)}
          </Fold>
        ) : null}

        <Fold title={L({ en: 'Starter habit packs', hi: 'शुरुआती आदत पैक' })} open={!!open.packs} onToggle={() => toggle('packs')}>
          <HabitPacks />
        </Fold>

        <Card style={{ gap: 6, padding: space(2) }}>
          <Text style={s.small}>TIME MENTOR · SCREEN TIME</Text>
          <Text style={s.body}>{L(mentorLine(loggedOn(cols, today) ? scrToday : null, st.limit, week))}</Text>
          <Button compact kind="soft" label="Open Time Mentor" onPress={() => router.push('/time-mentor' as never)} />
        </Card>

        {done.length ? (
          <Fold title={`Completed (${done.length})`} open={!!open.done} onToggle={() => toggle('done')}>
            {done.slice(0, 10).map((g) => <Text key={g.id} style={s.body}>✓ {g.title}</Text>)}
          </Fold>
        ) : null}

        <Button kind="ghost" compact label="Full goal tree (year → week, sub-goals)" onPress={() => router.push('/goal-tree' as never)} />
      </ScrollView>
      <GoalWizard visible={wizard} onClose={() => setWizard(false)} focusCount={focus.length} />
    </SafeAreaView>
  );
}

function Fold({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={s.fold}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { tap(); onToggle(); }} style={s.foldHead}>
        <Text style={s.foldTitle}>{title}</Text>
        <Text style={s.foldChev}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? <View style={{ gap: 10, paddingTop: 4, paddingBottom: 6 }}>{children}</View> : null}
    </View>
  );
}

// ---------- one compact goal card ----------
function GoalCard({ g, isFocus, canFocus, all, today, lang, one, put }: { g: StudioGoal; isFocus: boolean; canFocus: boolean; all: StudioGoal[]; today: string; lang: NudgeLang; one: 'en' | 'hi'; put: Put }) {
  const { state } = useStore();
  const cols = state.collections;
  const L = (l: Lx) => say(l, lang);
  const O = (l: Lx) => l[one]; // one language where space is tight
  const [expanded, setExpanded] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [nextText, setNextText] = useState('');
  const [edit, setEdit] = useState<null | { why: string; identity: string; leadAction: string; leadPerWeek: string }>(null);
  const pace = paceOf(g, all, today);
  const area = AREAS.find((x) => x.key === g.area);
  const dl = daysLeft(g, today);
  const log = logOn(cols, g.id, today);
  const moved = movedThisWeek(cols, g.id, today);
  const lead = leadScore(cols, g, today);
  const nudge = nudgeFor(cols, g.id, today);
  const ms = nextMilestone(g);
  const hasNumber = !!g.target && g.target > 0;
  const pct = Math.round(pace.progress * 100);
  const sub = [hasNumber ? `${g.current ?? 0}/${g.target}${g.unit ? ' ' + g.unit : ''}` : null, PACE[pace.pace].label, dl !== null && pace.pace !== 'done' ? (dl >= 0 ? `${dl}d left` : `${-dl}d over`) : null].filter(Boolean).join(' · ');
  const tagline = g.identity ? O({ en: `I am becoming someone who ${g.identity}`, hi: `मैं ऐसा इंसान बन रहा/रही हूँ जो ${g.identity}` }) : g.why ? `${O({ en: 'Why', hi: 'क्यों' })}: ${g.why}` : '';

  const pick = (c: Closer) => {
    put('journal_entries', goalLogRow(g.id, today, c, c === 'no' && log?.why ? { why: log.why } : undefined));
    setNote(log?.note ?? '');
    setNoteOpen(c !== 'no');
  };

  return (
    <Card style={s.card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${g.title}, ${hasNumber ? pct + ' percent' : 'no number'}. Tap for details`} onPress={() => setExpanded(!expanded)} style={{ gap: 5 }}>
        <View style={s.row}>
          <Text style={s.title} numberOfLines={2}>{area?.emoji ?? '🎯'} {g.title}</Text>
          {hasNumber || pace.pace === 'done' ? <Text style={s.pct}>{pct}%</Text> : null}
          <Text style={s.foldChev}>{expanded ? '▴' : '▾'}</Text>
        </View>
        {hasNumber ? <ProgressBar value={pace.progress} color={pace.pace === 'behind' || pace.pace === 'overdue' ? colors.attention : colors.primary} height={6} /> : null}
        <Text style={[s.small, { color: PACE[pace.pace].color }]} numberOfLines={1}>{sub}{isAuto(g) ? ' · fills itself' : ''}</Text>
        {tagline ? <Text style={s.tagline} numberOfLines={1}>{tagline}</Text> : null}
      </Pressable>

      <CloserButtons value={log?.closer ?? null} lang={one} onPick={pick} />
      {log?.closer === 'no' && !log.why ? (
        <View style={{ gap: 6 }}>
          <Text style={s.small}>{L(cheer('no', moved))}</Text>
          <WhyChips lang={one} onPick={(w) => put('journal_entries', goalLogRow(g.id, today, 'no', { why: w }))} />
        </View>
      ) : null}
      {noteOpen && log && log.closer !== 'no' ? (
        <View style={{ gap: 6 }}>
          <Text style={[s.small, { color: colors.success }]}>{L(cheer(log.closer, moved))}</Text>
          <View style={s.row}>
            <TextInput value={note} onChangeText={setNote} placeholder={O({ en: 'What did you do? (optional, one line)', hi: 'क्या किया? (वैकल्पिक, एक लाइन)' })} placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={140} />
            <Button compact kind="soft" label="Save" onPress={() => { put('journal_entries', goalLogRow(g.id, today, log.closer, { note })); setNoteOpen(false); }} />
            <IconButton icon="close" label="Skip the note" onPress={() => setNoteOpen(false)} />
          </View>
        </View>
      ) : log?.note ? <Text style={s.small} numberOfLines={1}>{O({ en: 'Today', hi: 'आज' })}: {log.note}</Text> : null}

      <View style={{ gap: 4 }}>
        <GoalChain chain={chainOf(cols, g.id, today)} />
        <Text style={s.small}>{O({ en: `${moved} day${moved === 1 ? '' : 's'} closer this week · last 4 weeks above`, hi: `इस हफ़्ते ${moved} दिन करीब · ऊपर पिछले 4 हफ़्ते` })}</Text>
      </View>
      {lead ? <Text style={[s.small, { color: lead.status === 'behind' ? colors.accentText : colors.primaryText }]}>📊 {O(leadLine(lead))}</Text> : null}

      {g.nextAction ? (
        <View style={s.row}>
          <Text style={s.action} numberOfLines={2}>→ {g.nextAction}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next action done" hitSlop={8} style={s.done} onPress={() => {
            tap('success');
            const row = logForActionDone(cols, g, today);
            if (row) put('journal_entries', row);
            put('goals', completeAction(g) as { id: string });
          }}><Text style={s.doneText}>✓</Text></Pressable>
        </View>
      ) : (
        <View style={s.row}>
          <TextInput value={nextText} onChangeText={setNextText} placeholder={O({ en: 'Next step (under 30 minutes)', hi: 'अगला कदम (30 मिनट से कम)' })} placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={120} />
          <Button compact kind="soft" label="Set" disabled={!nextText.trim()} onPress={() => { const t = nextText.trim(); put('goals', { id: g.id, nextAction: t, fullAction: null }); put('planner_items', { id: uid(), title: t, date: today, priority: 'high', durationMin: 30, done: false, goalId: g.id }); setNextText(''); }} />
        </View>
      )}
      {nudge ? (
        <View style={{ gap: 6 }}>
          <Text style={s.nudge}>{L(nudge)}</Text>
          {!isShrunk(g) ? <Button compact kind="soft" label={O({ en: 'Make the next step 2 minutes', hi: 'अगला कदम 2 मिनट का करो' })} onPress={() => put('goals', shrinkPatch(g, one))} /> : null}
        </View>
      ) : null}

      {expanded ? (
        <View style={s.details}>
          <Text style={s.small}>{O({ en: 'WHY IT MATTERS', hi: 'यह क्यों ज़रूरी है' })}</Text>
          <Text style={s.why}>{g.why || O({ en: 'Not written yet. Add it below: a clear reason keeps you going on hard days.', hi: 'अभी नहीं लिखा। नीचे जोड़ो: साफ़ कारण मुश्किल दिनों में टिकाए रखता है।' })}</Text>
          {g.identity ? <Text style={s.body}>🌱 {O({ en: `I am becoming someone who ${g.identity}`, hi: `मैं ऐसा इंसान बन रहा/रही हूँ जो ${g.identity}` })}</Text> : null}
          {g.ifThen ? <Text style={s.body}>🔗 {g.ifThen}</Text> : null}
          {g.premortem ? <Text style={s.small}>{O({ en: 'Pre-mortem', hi: 'पहले से सोचा जोखिम' })}: {g.premortem}</Text> : null}
          {ms ? <Text style={[s.small, { color: colors.success }]}>🏁 {O(ms)}</Text> : null}
          {g.fullAction ? <Text style={s.small}>{O({ en: 'Full step waiting after the 2-minute version', hi: '2 मिनट के बाद पूरा कदम' })}: {g.fullAction}</Text> : null}
          {edit ? (
            <View style={{ gap: 6 }}>
              <TextInput value={edit.why} onChangeText={(v) => setEdit({ ...edit, why: v })} placeholder="Why does this matter to you?" placeholderTextColor={colors.muted} style={s.input} maxLength={160} />
              <TextInput value={edit.identity} onChangeText={(v) => setEdit({ ...edit, identity: v })} placeholder="I am becoming someone who…" placeholderTextColor={colors.muted} style={s.input} maxLength={100} />
              <View style={s.row}>
                <TextInput value={edit.leadAction} onChangeText={(v) => setEdit({ ...edit, leadAction: v })} placeholder="Weekly key action" placeholderTextColor={colors.muted} style={[s.input, { flex: 2 }]} maxLength={80} />
                <TextInput value={edit.leadPerWeek} onChangeText={(v) => setEdit({ ...edit, leadPerWeek: v.replace(/[^0-9]/g, '') })} placeholder="×/week" keyboardType="numeric" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={2} />
              </View>
              <View style={s.wrap}>
                <Button compact kind="gold" label="Save" onPress={() => { put('goals', detailsPatch(g.id, edit)); setEdit(null); }} />
                <Button compact kind="ghost" label="Cancel" onPress={() => setEdit(null)} />
              </View>
            </View>
          ) : (
            <>
              <View style={s.wrap}>
                <Pill label={g.horizon} tone="sand" />
                {isAuto(g) ? <Pill label="fills itself from your records" tone="sage" icon="sparkles-outline" /> : null}
              </View>
              <View style={s.wrap}>
                <Button compact kind="soft" label="Edit why, identity, lead measure" onPress={() => setEdit({ why: g.why ?? '', identity: g.identity ?? '', leadAction: g.leadAction ?? '', leadPerWeek: g.leadPerWeek ? String(g.leadPerWeek) : '' })} />
                {!isFocus ? <Button compact kind="soft" label="Make it a focus goal" disabled={!canFocus} onPress={() => put('goals', { id: g.id, focus: true })} /> : <Button compact kind="ghost" label="Not a focus goal" onPress={() => put('goals', { id: g.id, focus: false })} />}
                <Button compact kind="ghost" label="Mark complete" onPress={() => put('goals', { id: g.id, status: 'done' })} />
              </View>
            </>
          )}
        </View>
      ) : null}
    </Card>
  );
}

// ---------- weekly review: each goal's last 7 days, wins, what blocked, and next week's one action per goal ----------
const WHY_WORD: Record<string, string> = { time: 'no time', unclear: 'step unclear', avoided: 'avoided', energy: 'low energy', other: 'other' };
function WeeklyReview({ goals, today, lang, put, onDone }: { goals: StudioGoal[]; today: string; lang: NudgeLang; put: Put; onDone: () => void }) {
  const { state } = useStore();
  const cols = state.collections;
  const L = (l: Lx) => say(l, lang);
  const [wins, setWins] = useState('');
  const [blocked, setBlocked] = useState('');
  const [next, setNext] = useState<Record<string, string>>({});
  const days = daysEnding(today, 7);
  const weeks = goals.map((g) => ({ g, w: goalWeek(cols, g.id, days) }));
  const typed = !!(wins.trim() || blocked.trim() || Object.values(next).some((v) => v.trim()));

  const save = () => {
    const per: ReviewGoal[] = weeks.map(({ g, w }) => ({ goalId: g.id, title: g.title, yes: w.yes, small: w.small, no: w.no, lead: g.leadPerWeek ? { done: w.yes, target: g.leadPerWeek } : null, next: next[g.id] ?? '' }));
    put('journal_entries', reviewRow(weekKey(today), { wins, blocked, next: '' }, new Date(), per));
    for (const { g } of weeks) {
      const t = (next[g.id] ?? '').trim();
      if (!t) continue;
      put('goals', { id: g.id, nextAction: t.slice(0, 120), fullAction: null });
      put('planner_items', { id: uid(), title: t.slice(0, 120), date: today, priority: 'high', durationMin: 30, done: false, goalId: g.id });
    }
    tap('success');
    setWins(''); setBlocked(''); setNext({});
    onDone();
  };

  return (
    <Card tone="honey" style={{ gap: 10 }}>
      <Text style={[s.small, { color: colors.accentText }]}>{L({ en: 'WEEKLY REVIEW · LAST 7 DAYS · 3 MINUTES', hi: 'साप्ताहिक समीक्षा · पिछले 7 दिन · 3 मिनट' })}</Text>
      {weeks.map(({ g, w }) => (
        <View key={g.id} style={{ gap: 4 }}>
          <Text style={s.title} numberOfLines={1}>{g.title}</Text>
          <Text style={s.small}>✓ {w.yes} real · ◔ {w.small} small · {w.no} not today · {w.unrecorded} not recorded{g.leadPerWeek ? ` · lead ${w.yes}/${g.leadPerWeek}` : ''}</Text>
          {w.whys.length ? <Text style={s.small}>What got in the way: {[...new Set(w.whys)].map((x) => WHY_WORD[x]).join(', ')}</Text> : null}
          {w.notes.slice(-3).map((n, i) => <Text key={i} style={s.small}>• {n}</Text>)}
          <TextInput value={next[g.id] ?? ''} onChangeText={(v) => setNext({ ...next, [g.id]: v })} placeholder="Next week's one action for this goal" placeholderTextColor={colors.muted} style={s.input} maxLength={120} />
        </View>
      ))}
      <TextInput value={wins} onChangeText={setWins} placeholder="Wins: what worked this week?" placeholderTextColor={colors.muted} style={s.input} maxLength={200} />
      <TextInput value={blocked} onChangeText={setBlocked} placeholder="What blocked you?" placeholderTextColor={colors.muted} style={s.input} maxLength={200} />
      <Text style={s.small}>{L({ en: 'Each next action replaces that goal\'s current next step and goes into today\'s planner.', hi: 'हर अगला कदम उस लक्ष्य का मौजूदा कदम बदलेगा और आज के प्लानर में जाएगा।' })}</Text>
      <Button kind="gold" compact label="Save review" disabled={!typed} onPress={save} />
    </Card>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2), paddingBottom: 140, gap: space(1.25), maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { gap: 8, paddingHorizontal: space(1.75), paddingVertical: space(1.5) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  lead: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  title: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.ink },
  pct: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, color: colors.ink },
  tagline: { fontFamily: fonts.bodyMedium, fontSize: 12.5, fontStyle: 'italic', color: colors.primaryText },
  action: { flex: 1, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 18, color: colors.ink },
  done: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: colors.primaryText, fontFamily: fonts.bodyBold, fontSize: 15 },
  nudge: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 17, color: colors.accentText },
  why: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: colors.ink },
  details: { gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 8 },
  link: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.primaryText, paddingVertical: 6 },
  fold: { backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space(1.75), paddingVertical: space(0.5), borderWidth: 1, borderColor: colors.hairline },
  foldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  foldTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.ink, flex: 1 },
  foldChev: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted },
  sciLine: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: colors.ink },
  sciBook: { fontFamily: fonts.body, fontSize: 11.5, color: colors.muted },
  input: { minHeight: 40, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.hairline, paddingHorizontal: space(1.25), fontFamily: fonts.body, fontSize: 14, color: colors.ink },
});
