// MY NOTIFICATION BRAIN: each person configures their own mentor: which categories, how often, when, how loud, what tone,
// and sees honestly what was scheduled, delivered, opened and acted on. Nothing here is simulated: the test button sends a
// real notification and the status below comes from the phone's own notification tray and from the person's taps.
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useNotifSchedule } from '@/components/notification-bridge';
import { IconButton, Pill, ScreenHeader, Sheet } from '@/components/kit';
import { Button, Card, Chip, SectionTitle, T } from '@/components/ui';
import { CATEGORIES, type BrainPrefs, type CategoryKey, type CatPref, PERSONALITIES, brainOf, brainRow, suggestionsFrom, type Priority } from '@/lib/brain';
import { configOf } from '@/lib/discipline';
import { totals } from '@/lib/notif-log';
import { permissionStatus, scheduledCount, sendTest } from '@/lib/notifications';
import { say } from '@/lib/nudges';
import { customOf, customRow, occasionRow, occasionsOf, validMd, validTime } from '@/lib/reminders';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const PRIORITY_LABEL: Record<Priority, string> = { 1: 'Low', 2: 'Normal', 3: 'High' };

export default function NotificationBrain() {
  const { state, dispatch } = useStore();
  const { sched, refresh, log, stats } = useNotifSchedule();
  const lang = configOf(state.collections).nudgeLang;
  const prefs = brainOf(state.collections);
  const save = (b: BrainPrefs) => dispatch({ type: 'col/put', table: 'journal_entries', row: brainRow(b) });
  const setCat = (k: CategoryKey, patch: Partial<CatPref>) => save({ ...prefs, cats: { ...prefs.cats, [k]: { ...prefs.cats[k], ...patch } } });
  const [perm, setPerm] = useState('…');
  const [open, setOpen] = useState<CategoryKey | null>(null);
  const [testMsg, setTestMsg] = useState<string>();
  const [real, setReal] = useState<number | null>(null);
  const [rem, setRem] = useState({ text: '', time: '' });
  const [occ, setOcc] = useState({ name: '', md: '' });
  const [instr, setInstr] = useState(prefs.instructions);

  useEffect(() => {
    permissionStatus().then(setPerm);
    scheduledCount().then(setReal);
  }, [sched.at]);
  const now = Date.now();
  const t = totals(log, now);
  const suggestions = suggestionsFrom(stats, prefs);
  const reminders = customOf(state.collections);
  const occasions = occasionsOf(state.collections);

  const runTest = async () => {
    setTestMsg(undefined);
    if (Platform.OS === 'web') return setTestMsg('Notifications only work in the Android app.');
    if ((await permissionStatus()) !== 'granted') return setTestMsg('Notification permission is off. Allow it first (button above).');
    try {
      await sendTest(5);
      setTestMsg('Sent. It should appear in about 5 seconds. Close the app to test the closed-app case.');
      setTimeout(async () => {
        const shown = (await Notifications.getPresentedNotificationsAsync()).some((n) => (n.request.content.data as { kind?: string } | undefined)?.kind === 'test');
        setTestMsg(shown ? 'Delivered: the test notification is in your tray. The pipeline works.' : 'Not seen in the tray yet. If it never shows: allow notifications, set battery use for My Mentor to "Unrestricted", and turn off "Do not disturb".');
      }, 9000);
    } catch (e) {
      setTestMsg(`Could not schedule the test: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="My Notification Brain" hi="मेरा नोटिफ़िकेशन ब्रेन" left={<IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />} />

        <Card tone={perm === 'granted' ? 'sage' : 'honey'} style={{ gap: 8 }}>
          <T variant="label">DELIVERY CHECK</T>
          <View style={s.chips}>
            <Pill label={perm === 'granted' ? 'Permission on' : perm === 'unsupported' ? 'Web: not supported' : 'Permission OFF'} tone={perm === 'granted' ? 'sage' : 'firm'} />
            <Pill label={`${real ?? sched.count} scheduled on the phone`} tone="sky" />
          </View>
          {perm !== 'granted' && perm !== 'unsupported' ? <Button compact kind="gold" label={perm === 'denied' ? 'Open phone settings' : 'Allow notifications'} onPress={async () => { if (perm === 'denied') await Linking.openSettings(); else await Notifications.requestPermissionsAsync(); setPerm(await permissionStatus()); refresh(); }} /> : null}
          <T variant="caption">Last 7 days: {t.due} due · {t.delivered} seen in the tray · {t.opened} opened · {t.acted} acted on. "Scheduled" is never counted as delivered; Android only lets us confirm delivery when a notification is in your tray.</T>
          {sched.error ? <T variant="caption" style={{ color: colors.firmText }}>{sched.error}</T> : null}
          <Button compact kind="soft" label="Send a test notification" onPress={runTest} />
          {testMsg ? <T variant="caption">{testMsg}</T> : null}
          <T variant="caption">Phones can delay or block notifications to save battery. For reliability: Settings → Apps → My Mentor → Battery → Unrestricted.</T>
        </Card>

        <SectionTitle title="Mentor personality" />
        <Card style={{ gap: 10 }}>
          <View style={s.chips}>{PERSONALITIES.map((p) => <Chip key={p.key} label={say(p.label, lang === 'both' ? 'en' : lang)} selected={prefs.personality === p.key} onPress={() => save({ ...prefs, personality: p.key })} />)}</View>
          <T variant="caption">Your own instructions to the mentor (used in notifications' tone and in Krishna's chat):</T>
          <TextInput value={instr} onChangeText={setInstr} onEndEditing={() => save({ ...prefs, instructions: instr.trim() })} placeholder={`e.g. "Don't allow me to make excuses."`} placeholderTextColor={colors.muted} style={[s.input, { minHeight: 72 }]} multiline maxLength={400} />
        </Card>

        <SectionTitle title="Limits" />
        <Card style={{ gap: 10 }}>
          <T variant="body">Most notifications per day (all categories): {prefs.dailyCap}</T>
          <View style={s.chips}>{[10, 20, 30, 45].map((n) => <Chip key={n} label={`${n}`} selected={prefs.dailyCap === n} onPress={() => save({ ...prefs, dailyCap: n })} />)}</View>
          <T variant="body">If I don't answer the wake-up reminder, follow up:</T>
          <View style={s.chips}>{[0, 1, 2].map((n) => <Chip key={n} label={n === 0 ? 'Never' : `${n} time${n > 1 ? 's' : ''} (20 min apart)`} selected={prefs.wakeFollowUps === n} onPress={() => save({ ...prefs, wakeFollowUps: n })} />)}</View>
          <T variant="caption">Quiet hours, wake and sleep times are set in Settings and Onboarding. The wake-up reminder always comes at the time you set.</T>
        </Card>

        {suggestions.length ? (
          <>
            <SectionTitle title="Suggestions (you decide)" />
            {suggestions.map((x) => (
              <Card key={x.cat} tone="honey" style={{ gap: 8 }}>
                <T variant="body">{say(x.text, lang === 'both' ? 'en' : lang)}</T>
                <View style={s.chips}>
                  <Button compact kind="gold" label="Yes, change it" onPress={() => setCat(x.cat, x.patch)} />
                  <Button compact kind="ghost" label="Keep as it is" onPress={() => setOpen(null)} />
                </View>
              </Card>
            ))}
          </>
        ) : null}

        <SectionTitle title="Categories" />
        {CATEGORIES.map((c) => {
          const p = prefs.cats[c.key];
          const st = stats[c.key];
          return (
            <Card key={c.key} style={{ gap: 6 }}>
              <View style={s.between}>
                <View style={{ flex: 1 }}>
                  <T variant="title">{c.emoji} {say(c.label, lang === 'both' ? 'en' : lang)}</T>
                  <T variant="caption">{p.on ? `up to ${p.max}/day · ${PRIORITY_LABEL[p.priority]}${p.days ? ` · ${p.days.map((d) => DAYS[d]).join('')}` : ''}${p.start && p.end ? ` · ${p.start}–${p.end}` : ''}` : 'Off'}{st ? ` · ${st.responded}/${st.fired} opened this week` : ''}</T>
                </View>
                <Switch value={p.on} onValueChange={(v) => setCat(c.key, { on: v })} accessibilityLabel={`${c.label.en} on or off`} />
              </View>
              {p.on ? <Button compact kind="ghost" label={open === c.key ? 'Hide options' : 'Options'} onPress={() => setOpen(open === c.key ? null : c.key)} /> : null}
              {open === c.key && p.on ? (
                <View style={{ gap: 8 }}>
                  <T variant="caption">Most per day</T>
                  <View style={s.chips}>{[1, 2, 3, 5, 8].map((n) => <Chip key={n} label={`${n}`} selected={p.max === n} onPress={() => setCat(c.key, { max: n })} />)}</View>
                  <T variant="caption">Priority (higher wins when two collide or the daily limit is reached)</T>
                  <View style={s.chips}>{([1, 2, 3] as Priority[]).map((n) => <Chip key={n} label={PRIORITY_LABEL[n]} selected={p.priority === n} onPress={() => setCat(c.key, { priority: n })} />)}</View>
                  <T variant="caption">Days</T>
                  <View style={s.chips}>{DAYS.map((d, i) => { const on = !p.days || p.days.includes(i); return <Chip key={i} label={d} selected={on} onPress={() => { const cur = p.days ?? [0, 1, 2, 3, 4, 5, 6]; const nx = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort(); setCat(c.key, { days: nx.length === 7 || nx.length === 0 ? undefined : nx }); }} />; })}</View>
                  <T variant="caption">Time window (only between these times; wake-up and your own reminders ignore it)</T>
                  <View style={s.chips}>
                    <Chip label="Any time" selected={!p.start} onPress={() => setCat(c.key, { start: undefined, end: undefined })} />
                    <Chip label="Morning 06–12" selected={p.start === '06:00'} onPress={() => setCat(c.key, { start: '06:00', end: '12:00' })} />
                    <Chip label="Afternoon 12–18" selected={p.start === '12:00'} onPress={() => setCat(c.key, { start: '12:00', end: '18:00' })} />
                    <Chip label="Evening 18–22" selected={p.start === '18:00'} onPress={() => setCat(c.key, { start: '18:00', end: '22:00' })} />
                  </View>
                </View>
              ) : null}
            </Card>
          );
        })}

        <SectionTitle title="My own reminders" />
        <Card style={{ gap: 8 }}>
          {reminders.map((r) => (
            <View key={r.id} style={s.between}>
              <T variant="body">🔔 {r.time} · {r.text}</T>
              <Button compact kind="ghost" label="Remove" onPress={() => dispatch({ type: 'col/del', table: 'journal_entries', id: r.id })} />
            </View>
          ))}
          <View style={s.row}>
            <TextInput value={rem.text} onChangeText={(v) => setRem({ ...rem, text: v })} placeholder="Remind me to…" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={100} />
            <TextInput value={rem.time} onChangeText={(v) => setRem({ ...rem, time: v })} placeholder="HH:MM" placeholderTextColor={colors.muted} style={[s.input, { width: 80 }]} maxLength={5} />
          </View>
          <Button compact kind="soft" label="Add reminder (every day)" disabled={!rem.text.trim() || !validTime(rem.time)} onPress={() => { dispatch({ type: 'col/put', table: 'journal_entries', row: customRow(uid(), rem.text, rem.time) }); setRem({ text: '', time: '' }); }} />
        </Card>
        <Card style={{ gap: 8 }}>
          <T variant="label">SPECIAL OCCASIONS (yearly)</T>
          {occasions.map((o) => (
            <View key={o.id} style={s.between}>
              <T variant="body">🎉 {o.md} · {o.name}</T>
              <Button compact kind="ghost" label="Remove" onPress={() => dispatch({ type: 'col/del', table: 'journal_entries', id: o.id })} />
            </View>
          ))}
          <View style={s.row}>
            <TextInput value={occ.name} onChangeText={(v) => setOcc({ ...occ, name: v })} placeholder="Birthday / anniversary…" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={60} />
            <TextInput value={occ.md} onChangeText={(v) => setOcc({ ...occ, md: v })} placeholder="MM-DD" placeholderTextColor={colors.muted} style={[s.input, { width: 80 }]} maxLength={5} />
          </View>
          <Button compact kind="soft" label="Add occasion" disabled={!occ.name.trim() || !validMd(occ.md)} onPress={() => { dispatch({ type: 'col/put', table: 'journal_entries', row: occasionRow(uid(), occ.name, occ.md) }); setOcc({ name: '', md: '' }); }} />
          <T variant="caption">You get a reminder the evening before and one in the morning of the day.</T>
        </Card>

        <Card tone="sand" style={{ gap: 6 }}>
          <T variant="label">HOW DECISIONS ARE MADE</T>
          <T variant="caption">Every planned notification gets a score: 30 × its category priority, plus up to 40 for urgency (a deadline one hour away beats one five hours away), plus or minus 10 from how often you open that category, minus 2 for each one already kept that day in the same category. Categories that are off, outside their days or time window are dropped; two within 8 minutes: the higher score wins; then each category's daily maximum and your overall daily limit apply, lowest score first. Wake-up and your own reminders are never dropped by limits. Nothing changes your settings without asking you first.</T>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: space(6), gap: space(1.5), maxWidth: 640, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.5), color: colors.ink, backgroundColor: colors.surface },
});
