// "My 7-Day Start" on Today: pick a routine you never skip, then one tiny step a day. Counts only real actions.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chip, T, tap } from '@/components/ui';
import { brainOf, brainRow } from '@/lib/brain';
import { configOf } from '@/lib/discipline';
import { dateKey } from '@/lib/metrics';
import { say } from '@/lib/nudges';
import { ANCHORS, FEWER_PATCH, STEPS, WHYS, type AnchorKey, type Why, isTime, starterOf, starterRow, viewOf, whyRow, whysOf } from '@/lib/starter';
import { actionsMap } from '@/lib/starter-data';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

export function StarterCard() {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const today = dateKey();
  const cfg = starterOf(state.collections);
  const view = viewOf(cfg, today, cfg ? actionsMap(state, cfg.startedOn, today) : {});
  const [anchor, setAnchor] = useState<AnchorKey>('tea');
  const [time, setTime] = useState('07:30');
  const [applied, setApplied] = useState<string>();
  const put = (row: Record<string, unknown> & { id: string }) => dispatch({ type: 'col/put', table: 'journal_entries', row });
  const answeredWhy = whysOf(state.collections).some((w) => w.date === today);

  // ---- not started: explain and start ----
  if (!cfg || cfg.stopped) {
    return (
      <Card tone="honey" style={{ gap: 10 }}>
        <T variant="label" style={{ color: colors.accentText }}>MY 7-DAY START · 1 MINUTE A DAY</T>
        <T variant="h2">{L({ en: 'Make opening this app a habit first.', hi: 'पहले इस ऐप को खोलना आदत बनाओ।' })}</T>
        <T variant="body">{L({ en: 'One tiny step a day, tied to a routine you never skip. Only 3–4 notifications a day while the habit forms. A missed day does not reset anything.', hi: 'रोज़ एक छोटा कदम, उस दिनचर्या से जुड़ा जो कभी नहीं छूटती। आदत बनने तक दिन में सिर्फ़ 3–4 नोटिफ़िकेशन। एक दिन छूटने से कुछ रीसेट नहीं होता।' })}</T>
        <T variant="caption">{L({ en: 'Open this app right after…', hi: 'इसके ठीक बाद ऐप खोलूँगा/खोलूँगी…' })}</T>
        <View style={s.chips}>
          {ANCHORS.map((a) => <Chip key={a.key} label={L(a.label)} selected={anchor === a.key} onPress={() => { setAnchor(a.key); setTime(a.time); }} />)}
        </View>
        <View style={s.row}>
          <T variant="caption">{L({ en: 'at', hi: 'समय' })}</T>
          <TextInput value={time} onChangeText={setTime} maxLength={5} placeholder="HH:MM" placeholderTextColor={colors.muted} style={[s.input, { width: 90 }]} accessibilityLabel="Reminder time" />
        </View>
        <Button kind="gold" label={L({ en: 'Start my 7 days', hi: 'मेरे 7 दिन शुरू करो' })} disabled={!isTime(time)} onPress={() => { tap('success'); put(starterRow({ startedOn: today, anchor, time, tiny: false, keepDiet: false, reviewed: false, stopped: false })); }} />
      </Card>
    );
  }

  // ---- graduated ----
  if (view.phase === 'graduated') {
    return (
      <Card tone="sage" style={{ gap: 8 }}>
        <T variant="label">7 DAYS COMPLETE 🎉</T>
        <T variant="h2">{L({ en: 'You built the opening habit. You decide what happens now.', hi: 'आपने ऐप खोलने की आदत बना ली। अब क्या हो, यह आप तय करो।' })}</T>
        <T variant="caption">{L({ en: 'Your notifications go back to your own My Notification Brain settings, unless you keep the light version.', hi: 'आपके नोटिफ़िकेशन आपकी अपनी My Notification Brain सेटिंग पर लौट जाएँगे, जब तक आप हल्का वर्ज़न न रखें।' })}</T>
        <View style={s.row}>
          <Button compact kind={cfg.keepDiet ? 'gold' : 'soft'} label={cfg.keepDiet ? L({ en: 'Light notifications kept ✓', hi: 'हल्के नोटिफ़िकेशन रखे ✓' }) : L({ en: 'Keep light notifications', hi: 'हल्के नोटिफ़िकेशन रखो' })} onPress={() => put({ id: 'starter:cfg', keepDiet: !cfg.keepDiet })} />
          <Button compact kind="ghost" label={L({ en: 'Hide this', hi: 'यह हटाओ' })} onPress={() => put({ id: 'starter:cfg', stopped: true })} />
        </View>
      </Card>
    );
  }

  // ---- active ----
  const dots = STEPS.map((_, i) => (i < view.idx ? '●' : i === view.idx ? (view.doneToday ? '●' : '◐') : '○')).join(' ');
  return (
    <Card tone={view.doneToday ? 'sage' : 'honey'} style={{ gap: 8 }}>
      <View style={s.between}>
        <T variant="label">MY 7-DAY START · STEP {Math.min(view.idx + 1, 7)} OF 7</T>
        <T variant="body">{dots}</T>
      </View>
      {view.doneToday ? (
        <>
          <T variant="h2">✓ {L({ en: 'Today\'s step is done.', hi: 'आज का कदम पूरा।' })}</T>
          <T variant="body">{L({ en: 'That is all that was needed. Tomorrow: one more tiny step.', hi: 'बस इतना ही चाहिए था। कल: एक और छोटा कदम।' })}</T>
        </>
      ) : (
        <>
          <T variant="h2">{L(view.step.title)}</T>
          <T variant="body">{L(view.step.how)}</T>
          <T variant="caption">🔗 {L(view.plan)}</T>
          {view.step.need === 'review' ? (
            <Button compact kind="gold" label={L({ en: 'I looked at my week: finish', hi: 'मैंने अपना हफ़्ता देखा: पूरा करो' })} onPress={() => { tap('success'); put({ id: 'starter:cfg', reviewed: true, reviewedOn: today }); }} />
          ) : null}
        </>
      )}
      <T variant="caption">{L({ en: `Used the app on ${view.usedLast7} of the last 7 days. Missing a day never resets this.`, hi: `पिछले 7 दिनों में से ${view.usedLast7} दिन ऐप इस्तेमाल किया। एक दिन छूटने से यह रीसेट नहीं होता।` })}</T>
      {view.comeback ? <T variant="caption" style={{ color: colors.success }}>{L({ en: 'Welcome back. Coming back is the habit.', hi: 'वापसी पर स्वागत। लौट आना ही आदत है।' })}</T> : null}

      {view.needsWhy && !answeredWhy ? (
        <View style={{ gap: 6 }}>
          <T variant="label">{L({ en: 'WHAT GOT IN THE WAY? (one tap)', hi: 'क्या रुकावट आई? (एक टैप)' })}</T>
          <View style={s.chips}>{WHYS.map((w) => <Chip key={w.key} label={L(w.label)} onPress={() => { put(whyRow(today, w.key as Why)); setApplied(w.key); }} />)}</View>
        </View>
      ) : null}
      {applied ? <WhyReply why={applied as Why} L={L} onFewer={() => { put(brainRow({ ...brainOf(state.collections), ...FEWER_PATCH })); put({ id: 'starter:cfg', keepDiet: true }); }} onTiny={() => put({ id: 'starter:cfg', tiny: true })} /> : null}

      <Button compact kind="ghost" label={L({ en: 'Stop this programme', hi: 'यह प्रोग्राम बंद करो' })} onPress={() => put({ id: 'starter:cfg', stopped: true })} />
    </Card>
  );
}

function WhyReply({ why, L, onFewer, onTiny }: { why: Why; L: (l: { en: string; hi: string }) => string; onFewer: () => void; onTiny: () => void }) {
  const w = WHYS.find((x) => x.key === why)!;
  const [done, setDone] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T variant="body">{L(w.reply)}</T>
      {w.fix === 'fewer' && !done ? <Button compact kind="gold" label={L({ en: 'Yes, cut to 3 a day', hi: 'हाँ, दिन में 3 करो' })} onPress={() => { onFewer(); setDone(true); }} /> : null}
      {w.fix === 'tiny' && !done ? <Button compact kind="gold" label={L({ en: 'Yes, make the step tiny', hi: 'हाँ, कदम छोटा करो' })} onPress={() => { onTiny(); setDone(true); }} /> : null}
      {done ? <T variant="caption">✓ {L({ en: 'Done. Nothing else changes without your yes.', hi: 'हो गया। आपकी हाँ के बिना और कुछ नहीं बदलेगा।' })}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1), flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.5), color: colors.ink, backgroundColor: colors.surface },
});
