// Starter habit packs: for people with "no habits". One tap adds up to 3 tiny habits, each with a minimum version.
// Starting with 1-3 habits works better than 10, so the card warns when the list is already long.
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { habitsWithMeta } from '@/lib/habits';
import { HABIT_PACKS, RECOMMENDED_MAX_HABITS, habitLoadHint, missingFrom } from '@/lib/goal-studio';
import { say } from '@/lib/nudges';
import { uid, useStore } from '@/lib/store';
import { colors } from '@/theme/tokens';

export function HabitPacks({ compact }: { compact?: boolean }) {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const habits = habitsWithMeta(state);
  const names = habits.map((h) => h.name);
  const [added, setAdded] = useState<string>();
  const hint = habitLoadHint(habits.length);
  const packs = HABIT_PACKS.filter((p) => missingFrom(p, names).length > 0);

  const addPack = (key: string) => {
    const pack = HABIT_PACKS.find((p) => p.key === key)!;
    const todo = missingFrom(pack, names).slice(0, RECOMMENDED_MAX_HABITS);
    tap('success');
    for (const h of todo) {
      const id = uid();
      dispatch({ type: 'addHabit', habit: { id, name: h.name, emoji: h.emoji, createdAt: new Date().toISOString() } });
      dispatch({ type: 'col/put', table: 'habit_meta', row: { id, name: h.name, emoji: h.emoji, minVersion: h.min, purpose: pack.title.en } });
    }
    setAdded(`${todo.length} added. Tomorrow, do only the minimum version if the day is hard.`);
  };

  if (!packs.length && !added) return null;
  return (
    <Card tone="honey" style={{ gap: 10 }}>
      <T variant="label" style={{ color: colors.accentText }}>{L({ en: 'START WITH A HABIT PACK', hi: 'हैबिट पैक से शुरू करो' })}</T>
      <T variant="body">{L({ en: 'Pick ONE pack. Each habit comes with a tiny minimum version for bad days. Three habits you keep beat ten you drop.', hi: 'सिर्फ़ एक पैक चुनो। हर आदत के साथ ख़राब दिनों के लिए छोटा न्यूनतम वर्ज़न है। जो तीन आदतें टिकें, वे दस छोड़ी हुई आदतों से बेहतर हैं।' })}</T>
      {hint ? <T variant="caption" style={{ color: colors.firmText }}>{L(hint)}</T> : null}
      {added ? <T variant="body" style={{ color: colors.success }}>✓ {added}</T> : null}
      {(compact ? packs.slice(0, 2) : packs).map((p) => (
        <View key={p.key} style={{ gap: 4, paddingVertical: 4 }}>
          <T variant="title">{L(p.title)}</T>
          <T variant="caption">{p.habits.map((h) => `${h.emoji} ${h.name} (min: ${h.min})`).join(' · ')}</T>
          <Button compact kind="gold" label={L({ en: 'Add this pack', hi: 'यह पैक जोड़ो' })} onPress={() => addPack(p.key)} />
        </View>
      ))}
    </Card>
  );
}
