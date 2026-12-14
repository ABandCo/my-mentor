// Small shared pieces for the daily goal log: the three "Closer today?" buttons, the "why not" chips and the 4-week dot chain.
// Used on the Goals tab and on Home (GoalToday). Kept tiny so several goals fit on one phone screen.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tap } from '@/components/ui';
import { CLOSER, NOT_WHY, type Closer, type NotWhy } from '@/lib/goal-log';
import type { L } from '@/lib/wisdom';
import { colors, fonts, radius } from '@/theme/tokens';

/** Dot colours: real step, small step, not today. Unrecorded is a plain grey ring (never shown as a miss). */
export const CLOSER_COLOR: Record<Closer, string> = { yes: colors.primary, small: '#9CC3A8', no: '#E3B9AC' };
const pick1 = (l: L, lang: string) => (lang === 'hi' ? l.hi : l.en);

export function CloserButtons({ value, onPick, lang }: { value: Closer | null; onPick: (c: Closer) => void; lang: string }) {
  return (
    <View style={s.row} accessibilityRole="radiogroup">
      {CLOSER.map((c) => {
        const on = value === c.key;
        return (
          <Pressable
            key={c.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={c.label.en}
            hitSlop={4}
            onPress={() => { tap(c.key === 'no' ? 'light' : 'success'); onPick(c.key); }}
            style={[s.btn, on && { backgroundColor: CLOSER_COLOR[c.key], borderColor: CLOSER_COLOR[c.key] }]}>
            <Text style={[s.btnText, on && c.key === 'yes' && { color: '#fff' }]} numberOfLines={1}>
              {c.key === 'yes' ? '✓ ' : c.key === 'small' ? '◔ ' : '· '}{pick1(c.short, lang)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function WhyChips({ value, onPick, lang }: { value?: NotWhy | null; onPick: (w: NotWhy) => void; lang: string }) {
  return (
    <View style={s.wrap}>
      {NOT_WHY.map((w) => (
        <Pressable key={w.key} accessibilityRole="button" accessibilityState={{ selected: value === w.key }} hitSlop={4} onPress={() => { tap(); onPick(w.key); }} style={[s.chip, value === w.key && { backgroundColor: colors.surfaceAlt, borderColor: colors.muted }]}>
          <Text style={s.chipText}>{pick1(w.label, lang)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** 28 small dots, oldest first, today last (outlined). */
export function GoalChain({ chain }: { chain: { date: string; closer: Closer | null }[] }) {
  const recorded = chain.filter((d) => d.closer).length;
  return (
    <View style={s.chain} accessibilityLabel={`Last ${chain.length} days: ${recorded} recorded`}>
      {chain.map((d, i) => (
        <View key={d.date} style={[s.dot, d.closer ? { backgroundColor: CLOSER_COLOR[d.closer] } : s.empty, i === chain.length - 1 && s.today]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  btn: { flex: 1, minHeight: 36, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.hairline, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: colors.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 32, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.hairline, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: colors.surface },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.ink },
  chain: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  empty: { backgroundColor: colors.surfaceAlt },
  today: { borderWidth: 1.5, borderColor: colors.ink, width: 8, height: 8, borderRadius: 4 },
});
