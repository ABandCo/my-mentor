// Time Mentor: honest screen-time awareness. On Android, minutes fill in automatically once the person turns on "Usage access"
// (typed numbers are never replaced); otherwise they type what Digital Wellbeing shows. The mentor compares them with THEIR
// limit, shows the week, turns the excess into hours and rupees (at their own hourly value), helps plan the moment they usually
// scroll, and offers the opt-in "pause before Instagram" screen. It cannot count reels or read other apps' screens.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton, Pill, ScreenHeader } from '@/components/kit';
import { Button, Card, Chip, SectionTitle, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { lastNDates } from '@/lib/metrics';
import {
  PAUSABLE, available as nativeAvailable, getPauseConfig, getPauseLog, getUsageMinutes, hasUsageAccess, isPauseServiceEnabled, openAccessibilitySettings, openAppDetails,
  openUsageAccessSettings, setPauseConfig, type PauseConfig, type PauseLogEntry,
} from '@/lib/native/mm-native';
import {
  APPS, AUTO_PACKAGES, CANNOT_COUNT_REELS, LIMITS, PAUSE_SECONDS, TRIGGERS, cfgOf, cfgRow, cleanHourly, dayTotal, dayWindow, isAutoOn, loggedOn, mentorLine, mergeAutoMinutes, minutesOn,
  pauseStats, reclaimLine, screenRow, valueLine, weekMinutes, weekOf, type AppKey,
} from '@/lib/screen-time';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

// The standard APK leaves the pause service out (see app.config.js); only the full build shows this card.
const pauseBuilt = Constants.expoConfig?.extra?.pauseService === true;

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

  // ---- Android: automatic minutes and the pause screen (native module; absent on web and old builds) ----
  const [usageOn, setUsageOn] = useState(false);
  const [serviceOn, setServiceOn] = useState(false);
  const [pause, setPause] = useState<PauseConfig>(() => getPauseConfig());
  const [pauseLog, setPauseLog] = useState<PauseLogEntry[]>([]);
  const [autoMsg, setAutoMsg] = useState<string>();
  const [hourlyDraft, setHourlyDraft] = useState('');
  const colsRef = useRef(cols);
  const syncing = useRef(false);
  useEffect(() => {
    colsRef.current = cols;
  }, [cols]);

  const syncAuto = useCallback(async () => {
    if (!nativeAvailable || syncing.current || !hasUsageAccess()) return;
    syncing.current = true;
    try {
      const pkgs = Object.values(AUTO_PACKAGES) as string[];
      let written = 0;
      for (const date of lastNDates(7)) {
        const { startMs, endMs } = dayWindow(date);
        const byPkg = await getUsageMinutes(pkgs, startMs, Math.min(endMs, Date.now()));
        const byApp: Partial<Record<AppKey, number>> = {};
        for (const [app, pkg] of Object.entries(AUTO_PACKAGES) as [AppKey, string][]) byApp[app] = byPkg[pkg] ?? 0;
        for (const r of mergeAutoMinutes(colsRef.current, date, byApp)) {
          dispatch({ type: 'col/put', table: 'journal_entries', row: r });
          written += 1;
        }
      }
      setAutoMsg(written ? `Updated ${written} app-days from your phone.` : 'Up to date with your phone.');
    } finally {
      syncing.current = false;
    }
  }, [dispatch]);

  const refreshNative = useCallback(() => {
    if (!nativeAvailable) return;
    setUsageOn(hasUsageAccess());
    setServiceOn(isPauseServiceEnabled());
    setPause(getPauseConfig());
    setPauseLog(getPauseLog(Date.now() - 7 * 86400000));
    void syncAuto();
  }, [syncAuto]);

  useEffect(() => {
    refreshNative();
    // Coming back from Android Settings: re-check what the person switched on.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') refreshNative();
    });
    return () => sub.remove();
  }, [refreshNative]);

  // Keep the pause screen's rupee line in step with the hourly value saved here.
  useEffect(() => {
    if (nativeAvailable && (cfg.hourlyValue ?? 0) !== pause.hourlyValue) setPause(setPauseConfig({ hourlyValue: cfg.hourlyValue ?? 0 }));
  }, [cfg.hourlyValue, pause.hourlyValue]);

  const savePause = (next: Partial<PauseConfig>) => {
    tap();
    setPause(setPauseConfig(next));
  };
  const toggleApp = (pkg: string) => savePause({ packages: pause.packages.includes(pkg) ? pause.packages.filter((p) => p !== pkg) : [...pause.packages, pkg] });
  const hourly = cfg.hourlyValue ?? 0;
  const valueTxt = valueLine(logged ? total : null, weekMinutes(week), hourly);
  const stats = pauseStats(pauseLog, Date.now() - 7 * 86400000);
  const appLabel = (pkg: string) => APPS.find((a) => AUTO_PACKAGES[a.key] === pkg)?.label ?? pkg;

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
          <T variant="label">{usageOn ? L({ en: 'TODAY\'S MINUTES (filled from your phone)', hi: 'आज के मिनट (फ़ोन से अपने-आप)' }) : L({ en: 'TODAY\'S MINUTES (from Digital Wellbeing)', hi: 'आज के मिनट (Digital Wellbeing से)' })}</T>
          {APPS.map((a) => {
            const cur = minutesOn(cols, today, a.key);
            return (
              <View key={a.key} style={s.row}>
                <T variant="body" style={{ width: 120 }}>{a.emoji} {a.label}</T>
                <T variant="caption" style={{ width: 54 }}>{cur} min{isAutoOn(cols, today, a.key) ? ' · auto' : ''}</T>
                <TextInput value={draft[a.key] ?? ''} onChangeText={(v) => setDraft({ ...draft, [a.key]: v.replace(/\D/g, '') })} keyboardType="numeric" placeholder="total" placeholderTextColor={colors.muted} style={[s.input, { width: 70 }]} maxLength={3} accessibilityLabel={`${a.label} total minutes today`} />
                <Button compact kind="soft" label="Set" disabled={!(draft[a.key] ?? '')} onPress={() => { tap('success'); put(screenRow(today, a.key, Number(draft[a.key]))); setDraft({ ...draft, [a.key]: '' }); }} />
                <Button compact kind="ghost" label="+15" onPress={() => put(screenRow(today, a.key, cur + 15))} />
              </View>
            );
          })}
          <T variant="body">{logged ? `${L({ en: 'Scrolling apps today', hi: 'आज स्क्रॉलिंग ऐप्स' })}: ${total} / ${cfg.limit} min` : L({ en: 'Nothing logged today yet.', hi: 'आज अभी कुछ दर्ज नहीं।' })}</T>
          <T variant="caption">{L(mentorLine(logged ? total : null, cfg.limit, week))}</T>
        </Card>

        {nativeAvailable ? (
          <Card tone={usageOn ? 'sage' : 'surface'} style={{ gap: 8 }}>
            <T variant="label">{L({ en: 'AUTOMATIC MINUTES', hi: 'अपने-आप मिनट' })}</T>
            {usageOn ? (
              <>
                <T variant="body">✓ {L({ en: 'On. Instagram, YouTube, Facebook and WhatsApp minutes fill in by themselves for the last 7 days. A number you type is never replaced.', hi: 'चालू। Instagram, YouTube, Facebook और WhatsApp के मिनट पिछले 7 दिनों के लिए अपने-आप भरते हैं। आपका लिखा नंबर कभी नहीं बदला जाता।' })}</T>
                <Button compact kind="soft" label={L({ en: 'Refresh now', hi: 'अभी ताज़ा करो' })} onPress={() => { tap(); void syncAuto(); }} />
                {autoMsg ? <T variant="caption">{autoMsg}</T> : null}
              </>
            ) : (
              <>
                <T variant="body">{L({ en: 'Let the phone fill your minutes, so you never have to type them.', hi: 'फ़ोन को आपके मिनट भरने दो, ताकि लिखना न पड़े।' })}</T>
                <T variant="caption">{L({ en: '1. Tap the button below.\n2. Find My Mentor in the list and tap it.\n3. Switch on "Permit usage access".\n4. Come back here: the minutes appear by themselves.', hi: '1. नीचे का बटन दबाओ।\n2. सूची में My Mentor ढूँढकर दबाओ।\n3. "Permit usage access" चालू करो।\n4. यहाँ वापस आओ: मिनट अपने-आप आ जाएँगे।' })}</T>
                <Button compact label={L({ en: 'Turn on automatic minutes', hi: 'अपने-आप मिनट चालू करो' })} onPress={() => { tap(); openUsageAccessSettings(); }} />
                <T variant="caption">{L({ en: 'This shows My Mentor only how many minutes each app was open. It cannot see what you watched or typed.', hi: 'इससे My Mentor को सिर्फ़ यह पता चलता है कि हर ऐप कितने मिनट खुला रहा। आपने क्या देखा या लिखा, यह नहीं दिखता।' })}</T>
              </>
            )}
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <T variant="label">{L({ en: 'VALUE OF MY TIME', hi: 'मेरे समय की क़ीमत' })}</T>
          <T variant="caption">{L({ en: 'What is one hour of your time worth? For example, your fee per hour.', hi: 'आपके एक घंटे की क़ीमत क्या है? जैसे आपकी प्रति घंटे की फ़ीस।' })}</T>
          <View style={s.row}>
            <T variant="body">₹</T>
            <TextInput value={hourlyDraft} onChangeText={(v) => setHourlyDraft(v.replace(/\D/g, ''))} keyboardType="numeric" placeholder={hourly ? String(hourly) : 'per hour'} placeholderTextColor={colors.muted} style={[s.input, { width: 110 }]} maxLength={7} accessibilityLabel="My time value in rupees per hour" />
            <T variant="caption">{L({ en: 'per hour', hi: 'प्रति घंटा' })}</T>
            <Button compact kind="soft" label="Save" disabled={!hourlyDraft} onPress={() => { tap('success'); put(cfgRow({ ...cfg, hourlyValue: cleanHourly(hourlyDraft) })); setHourlyDraft(''); }} />
          </View>
          {valueTxt ? <T variant="body">💰 {L(valueTxt)}</T> : <T variant="caption">{L({ en: 'Set your hourly value to see what scrolling costs you in rupees.', hi: 'प्रति घंटे की क़ीमत लिखो, फिर दिखेगा कि स्क्रॉलिंग रुपयों में कितनी पड़ती है।' })}</T>}
        </Card>

        {nativeAvailable && pauseBuilt ? (
          <Card style={{ gap: 8 }}>
            <T variant="label">{L({ en: 'PAUSE BEFORE APPS', hi: 'ऐप से पहले एक ठहराव' })}</T>
            <T variant="caption">{L({ en: 'When you open Instagram, a calm screen asks "What were you about to do?" and waits a few seconds. Go back, or open it anyway: your choice.', hi: 'Instagram खोलते ही एक शांत स्क्रीन पूछती है "आप क्या करने वाले थे?" और कुछ सेकंड रुकती है। वापस जाओ या फिर भी खोलो: आपकी मर्ज़ी।' })}</T>
            <View style={s.wrap}>
              <Chip label={L({ en: 'Pause on', hi: 'ठहराव चालू' })} selected={pause.enabled} onPress={() => savePause({ enabled: true })} />
              <Chip label={L({ en: 'Pause off', hi: 'ठहराव बंद' })} selected={!pause.enabled} onPress={() => savePause({ enabled: false })} />
            </View>
            <T variant="caption">{L({ en: 'Pause before:', hi: 'इनसे पहले ठहराव:' })}</T>
            <View style={s.wrap}>{PAUSABLE.map((pkg) => <Chip key={pkg} label={appLabel(pkg)} selected={pause.packages.includes(pkg)} onPress={() => toggleApp(pkg)} />)}</View>
            <T variant="caption">{L({ en: 'Wait before "Open anyway":', hi: '"फिर भी खोलो" से पहले रुकना:' })}</T>
            <View style={s.wrap}>{PAUSE_SECONDS.map((n) => <Chip key={n} label={`${n} s`} selected={pause.seconds === n} onPress={() => savePause({ seconds: n })} />)}</View>
            <Pill label={serviceOn ? 'Phone setting: on' : 'Phone setting: off'} tone={serviceOn ? 'sage' : 'sand'} />
            {pause.enabled && !serviceOn ? <T variant="caption" style={{ color: colors.firmText }}>{L({ en: 'Switched on here, but the phone setting is still off. Do the steps below once.', hi: 'यहाँ चालू है, पर फ़ोन की सेटिंग अभी बंद है। नीचे के कदम एक बार कर लो।' })}</T> : null}
            {!serviceOn ? (
              <>
                <T variant="caption">{L({ en: 'One-time set-up:\n1. Tap "Open App info". If Android says "Restricted setting", tap ⋮ (top right) → "Allow restricted settings" and confirm.\n2. Tap "Open Accessibility" → Installed apps (or Downloaded apps) → My Mentor: pause before apps → On.\n3. Come back here. The phone setting shows "on".', hi: 'एक बार की सेटिंग:\n1. "Open App info" दबाओ। अगर Android "Restricted setting" दिखाए, तो ⋮ (ऊपर दाएँ) → "Allow restricted settings" दबाकर पक्का करो।\n2. "Open Accessibility" दबाओ → Installed apps (या Downloaded apps) → My Mentor: pause before apps → On।\n3. यहाँ वापस आओ। फ़ोन सेटिंग "on" दिखेगी।' })}</T>
                <View style={s.wrap}>
                  <Button compact kind="soft" label="Open App info" onPress={() => { tap(); openAppDetails(); }} />
                  <Button compact kind="soft" label="Open Accessibility" onPress={() => { tap(); openAccessibilitySettings(); }} />
                </View>
              </>
            ) : null}
            <T variant="caption">{L({ en: 'Privacy: it only notices which app opened (Instagram, YouTube or Facebook). It never reads what is on your screen. Turn it off any time here or in Accessibility.', hi: 'गोपनीयता: यह सिर्फ़ जानता है कि कौन-सा ऐप खुला (Instagram, YouTube या Facebook)। आपकी स्क्रीन पर क्या है, यह कभी नहीं पढ़ता। यहाँ या Accessibility में कभी भी बंद करो।' })}</T>
            <T variant="body">{stats.paused ? L({ en: `This week: paused ${stats.paused} times, you went back ${stats.wentBack} times.`, hi: `इस हफ़्ते: ${stats.paused} बार ठहराव, ${stats.wentBack} बार आप वापस गए।` }) : L({ en: 'No pauses this week yet.', hi: 'इस हफ़्ते अभी कोई ठहराव नहीं।' })}</T>
          </Card>
        ) : null}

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
