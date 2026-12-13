// Time Mentor: honest screen-time awareness. You type the minutes your phone already shows (Digital Wellbeing / each app's
// activity screen); the mentor compares them with YOUR limit, shows the week, turns the excess into hours you could reclaim, and
// helps you plan what to do at the moment you usually scroll. It cannot count reels (see the first card for why).
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton, Pill, ScreenHeader } from '@/components/kit';
import { Button, Card, Chip, SectionTitle, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { APPS, CANNOT_COUNT_REELS, LIMITS, TRIGGERS, cfgOf, cfgRow, dayTotal, loggedOn, mentorLine, minutesOn, reclaimLine, screenRow, weekOf } from '@/lib/screen-time';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

export default function TimeMentor() {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const today = dateKey();
  const cols = state.collections;
  const cfg = cfgOf(cols);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string>();
  const logged = loggedOn(cols, today);
  const total = dayTotal(cols, today);
  const week = weekOf(cols, cfg.limit, today);
  const trig = TRIGGERS.find((t) => t.key === cfg.trigger);
  const reclaimTxt = reclaimLine(Math.max(0, (week.avg ?? 0) - cfg.limit));
  const maxBar = Math.max(cfg.limit * 1.5, ...week.days.map((d) => d.minutes), 1);
  const put = (row: Record<string, unknown> & { id: string }) => dispatch({ type: 'col/put', table: 'journal_entries', row });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Time Mentor" hi="समय का मार्गदर्शक" left={<IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />} />

        <Card tone="sand" style={{ gap: 6 }}>
          <T variant="label">WHAT THIS CAN AND CANNOT DO</T>
          <T variant="caption">{L(CANNOT_COUNT_REELS)}</T>
          <T variant="caption">{L({ en: 'To actually block or limit apps, use your phone\'s own Digital Wellbeing app timers and Focus mode (they work even when this app is closed). This app keeps you honest and helps you plan.', hi: 'ऐप ब्लॉक या सीमित करने के लिए अपने फ़ोन के Digital Wellbeing ऐप-टाइमर और Focus mode इस्तेमाल करो (ये इस ऐप के बंद होने पर भी चलते हैं)। यह ऐप आपको ईमानदार रखता है और योजना बनाने में मदद करता है।' })}</T>
        </Card>

        <Card style={{ gap: 8 }}>
          <T variant="label">{L({ en: 'TODAY\'S MINUTES (from Digital Wellbeing)', hi: 'आज के मिनट (Digital Wellbeing से)' })}</T>
          {APPS.map((a) => {
            const cur = minutesOn(cols, today, a.key);
            return (
              <View key={a.key} style={s.row}>
                <T variant="body" style={{ width: 120 }}>{a.emoji} {a.label}</T>
                <T variant="caption" style={{ width: 54 }}>{cur} min</T>
                <TextInput value={draft[a.key] ?? ''} onChangeText={(v) => setDraft({ ...draft, [a.key]: v.replace(/\D/g, '') })} keyboardType="numeric" placeholder="total" placeholderTextColor={colors.muted} style={[s.input, { width: 70 }]} maxLength={3} accessibilityLabel={`${a.label} total minutes today`} />
                <Button compact kind="soft" label="Set" disabled={!(draft[a.key] ?? '')} onPress={() => { tap('success'); put(screenRow(today, a.key, Number(draft[a.key]))); setDraft({ ...draft, [a.key]: '' }); }} />
                <Button compact kind="ghost" label="+15" onPress={() => put(screenRow(today, a.key, cur + 15))} />
              </View>
            );
          })}
          <T variant="body">{logged ? `${L({ en: 'Scrolling apps today', hi: 'आज स्क्रॉलिंग ऐप्स' })}: ${total} / ${cfg.limit} min` : L({ en: 'Nothing logged today yet.', hi: 'आज अभी कुछ दर्ज नहीं।' })}</T>
          <T variant="caption">{L(mentorLine(logged ? total : null, cfg.limit, week))}</T>
        </Card>

        <Card style={{ gap: 8 }}>
          <T variant="label">{L({ en: 'MY DAILY LIMIT FOR SCROLLING APPS', hi: 'स्क्रॉलिंग ऐप्स की मेरी रोज़ की सीमा' })}</T>
          <View style={s.wrap}>{LIMITS.map((n) => <Chip key={n} label={`${n} min`} selected={cfg.limit === n} onPress={() => put(cfgRow({ ...cfg, limit: n }))} />)}</View>
          <T variant="caption">{L({ en: 'Instagram, YouTube, Facebook and other apps count. WhatsApp is shown but not counted against the limit.', hi: 'Instagram, YouTube, Facebook और दूसरे ऐप गिने जाते हैं। WhatsApp दिखता है पर सीमा में नहीं गिना जाता।' })}</T>
        </Card>

        <SectionTitle title={L({ en: 'This week', hi: 'यह हफ़्ता' })} />
        <Card style={{ gap: 8 }}>
          <View style={s.bars}>
            {week.days.map((d) => (
              <View key={d.date} style={{ alignItems: 'center', flex: 1, gap: 2 }}>
                <View style={[s.bar, { height: Math.max(4, (d.minutes / maxBar) * 70), backgroundColor: !d.logged ? colors.hairline : d.minutes > cfg.limit ? colors.firm : colors.primary }]} />
                <T variant="caption">{d.date.slice(8)}</T>
              </View>
            ))}
          </View>
          <View style={s.wrap}>
            <Pill label={week.avg === null ? 'No days logged' : `Average ${week.avg} min (${week.loggedDays} days logged)`} tone="sand" />
            {week.trend !== 'unknown' ? <Pill label={week.trend === 'down' ? 'Down vs last week' : week.trend === 'up' ? 'Up vs last week' : 'Same as last week'} tone={week.trend === 'down' ? 'sage' : week.trend === 'up' ? 'firm' : 'sand'} /> : null}
            {week.overDays ? <Pill label={`${week.overDays} days over limit`} tone="gold" /> : null}
          </View>
          <T variant="caption">{L({ en: 'Grey bars are days you did not log: they are not counted as zero.', hi: 'धूसर बार वे दिन हैं जो दर्ज नहीं हुए: इन्हें शून्य नहीं गिना जाता।' })}</T>
          {reclaimTxt ? <T variant="body">⏳ {L(reclaimTxt)}</T> : null}
        </Card>

        <SectionTitle title={L({ en: 'When do you usually scroll?', hi: 'आप आमतौर पर कब स्क्रॉल करते हैं?' })} />
        <Card style={{ gap: 8 }}>
          <View style={s.wrap}>{TRIGGERS.map((t) => <Chip key={t.key} label={L(t.label)} selected={cfg.trigger === t.key} onPress={() => put(cfgRow({ ...cfg, trigger: t.key }))} />)}</View>
          {trig ? (
            <>
              <T variant="body">🔗 {L(trig.plan)}</T>
              <Button compact kind="gold" label={L({ en: 'Make this a habit with a tiny version', hi: 'इसे छोटे वर्ज़न वाली आदत बनाओ' })} onPress={() => {
                const names = state.habits.map((h) => h.name.toLowerCase());
                if (names.includes(trig.habit.name.toLowerCase())) return setMsg('You already have this habit.');
                const id = uid();
                dispatch({ type: 'addHabit', habit: { id, name: trig.habit.name, emoji: trig.habit.emoji, createdAt: new Date().toISOString() } });
                dispatch({ type: 'col/put', table: 'habit_meta', row: { id, name: trig.habit.name, emoji: trig.habit.emoji, minVersion: trig.habit.min, purpose: 'Replace scrolling' } });
                setMsg(`Added: ${trig.habit.emoji} ${trig.habit.name} (min: ${trig.habit.min})`);
              }} />
            </>
          ) : <T variant="caption">{L({ en: 'Choose the moment. The mentor will give you one specific replacement.', hi: 'वह पल चुनो। मेंटर आपको एक ठोस विकल्प देगा।' })}</T>}
          {msg ? <T variant="caption" style={{ color: colors.success }}>✓ {msg}</T> : null}
        </Card>

        <Button kind="ghost" label="Distraction log and focus sessions" onPress={() => router.push('/focus' as never)} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: space(6), gap: space(1.5), maxWidth: 640, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 96 },
  bar: { width: 16, borderRadius: 4 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: 8, color: colors.ink, backgroundColor: colors.surface, textAlign: 'center' },
});
