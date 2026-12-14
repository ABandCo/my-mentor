// Calm corner: a guided breathing timer (4 in, 4 hold, 6 out) with a soft sound that can be muted, a before/after mood
// tap, and 3 good things. The timer runs from a start timestamp, so it stays right if the screen sleeps.
import { useAudioPlayer } from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton, ScreenHeader } from '@/components/kit';
import { Button, Card, Chip, T, tap } from '@/components/ui';
import { liveRows } from '@/lib/collections';
import { BREATH, calmRow, calmWeek, goodOf, goodRow, goodStreak, phaseAt } from '@/lib/day-flow';
import { dateKey } from '@/lib/metrics';
import { uid, useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme/tokens';

const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const LENGTHS = [1, 3, 5];
const SOUND = require('../../assets/sounds/calm-breath.wav');
const CFG_ID = 'calmcfg:main';

export default function Calm() {
  const { state, dispatch } = useStore();
  const cols = state.collections;
  const today = dateKey();
  const cfgRow = liveRows(cols, 'journal_entries', 'createdAt').find((r) => r.id === CFG_ID);
  const muted = cfgRow?.muted === true;
  const player = useAudioPlayer(SOUND);

  const [len, setLen] = useState(3);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [sid, setSid] = useState('');
  const saved = goodOf(cols, today);
  const [good, setGood] = useState<string[]>(saved.length ? [...saved, '', '', ''].slice(0, 3) : ['', '', '']);

  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;
  const total = len * 60;
  const running = startedAt !== null && elapsed < total;
  const ph = phaseAt(elapsed);
  const phase = BREATH[ph.index];

  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [startedAt]);

  useEffect(() => {
    try {
      player.loop = true;
      player.volume = 0.6;
      if (running && !muted) player.play();
      else player.pause();
    } catch {
      /* sound is optional */
    }
  }, [running, muted, player]);

  useEffect(() => {
    if (startedAt && elapsed >= total && !finished) {
      setFinished(true);
      tap('success');
      dispatch({ type: 'col/put', table: 'journal_entries', row: calmRow(sid, today, len, before, null) });
    }
  }, [elapsed, total, startedAt, finished, dispatch, today, len, before, sid]);

  const scale = ph.index === 0 ? 1 : ph.index === 1 ? 1 : 0.6;
  const circle = useAnimatedStyle(() => ({
    transform: [{ scale: withTiming(running ? scale : 0.75, { duration: running ? phase.sec * 1000 : 400 }) }],
  }));

  const setMuted = (m: boolean) => dispatch({ type: 'col/put', table: 'journal_entries', row: { id: CFG_ID, kind: 'calmcfg', muted: m } });
  const week = calmWeek(cols, today);
  const streak = goodStreak(cols, today);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Calm corner" hi="शांत कोना" left={<IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />} />

        <Card tone="sage" style={{ gap: space(1.5), alignItems: 'center' }}>
          <T variant="label">BREATHE · 4 IN · 4 HOLD · 6 OUT</T>
          <View style={s.stage}>
            <Animated.View style={[s.circle, circle]} />
            <View style={s.center}>
              <T variant="h1">{running ? phase.name.en : finished ? 'Well done' : 'Ready'}</T>
              <T variant="hindi">{running ? phase.name.hi : ''}</T>
              {running ? <T variant="caption">{ph.left}s · {Math.max(0, Math.ceil((total - elapsed) / 60))} min left</T> : null}
            </View>
          </View>
          {!running ? (
            <>
              <View style={s.chips}>{LENGTHS.map((m) => <Chip key={m} label={`${m} min`} selected={len === m} onPress={() => setLen(m)} />)}</View>
              <T variant="caption">How do you feel right now?</T>
              <View style={s.chips}>{MOODS.map((m, i) => <Chip key={m} label={m} selected={before === i + 1} onPress={() => setBefore(i + 1)} />)}</View>
              <Button label={`▶ Start ${len} minute${len > 1 ? 's' : ''}`} onPress={() => { tap(); setFinished(false); setAfter(null); setSid(uid()); setStartedAt(Date.now()); setNow(Date.now()); }} />
            </>
          ) : (
            <Button kind="ghost" label="Stop" onPress={() => { setStartedAt(null); }} />
          )}
          <Chip label={muted ? '🔇 Sound off' : '🔈 Sound on'} selected={!muted} onPress={() => setMuted(!muted)} />
        </Card>

        {finished ? (
          <Card style={{ gap: 8 }}>
            <T variant="label">AND NOW?</T>
            <View style={s.chips}>{MOODS.map((m, i) => <Chip key={m} label={m} selected={after === i + 1} onPress={() => { setAfter(i + 1); dispatch({ type: 'col/put', table: 'journal_entries', row: calmRow(sid, today, len, before, i + 1) }); }} />)}</View>
            {after !== null && before !== null ? <T variant="caption">{after > before ? 'Calmer than before. Good.' : after === before ? 'Same as before. That is fine too.' : 'Still heavy. Talk to Krishna or to Priya.'}</T> : null}
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <T variant="label">3 GOOD THINGS TODAY</T>
          <T variant="caption">Small is fine: a cup of tea, a kind word, one task done.</T>
          {good.map((x, i) => (
            <TextInput key={i} value={x} onChangeText={(v) => setGood(good.map((y, j) => (j === i ? v : y)))} placeholder={`${i + 1}.`} placeholderTextColor={colors.muted} style={s.input} maxLength={120} />
          ))}
          <Button kind="soft" label="Save" disabled={!good.some((x) => x.trim())} onPress={() => { tap('success'); dispatch({ type: 'col/put', table: 'journal_entries', row: goodRow(today, good) }); }} />
          <T variant="caption">{streak > 0 ? `${streak} day${streak > 1 ? 's' : ''} in a row with good things written.` : 'Write them tonight before sleep.'}</T>
        </Card>

        <T variant="caption">This week: {week.sessions} calm session{week.sessions === 1 ? '' : 's'}, {week.minutes} minutes.</T>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: space(6), gap: space(1.5), maxWidth: 640, width: '100%', alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  stage: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: colors.primarySoft },
  center: { alignItems: 'center', gap: 2 },
  input: { borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm, padding: space(1.25), color: colors.ink, backgroundColor: colors.surface },
});
