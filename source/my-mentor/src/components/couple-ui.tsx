// Small shared pieces for the Couple Space screens: light blush palette (local to Couple Space), input, note bubble.
import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { T } from '@/components/ui';
import type { Lang } from '@/lib/couple-content';
import { useStore } from '@/lib/store';
import { colors, fonts, radius, space } from '@/theme/tokens';

/** Light romance tints used only in Couple Space (peach / blush, never dark). */
export const blush = { bg: '#FCEDE8', soft: '#FFF6F2', line: '#F3D5CB', text: '#9A4A3A' } as const;

export const useLang = (): Lang => useStore().state.profile.language;

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[cs.input, props.multiline && { minHeight: 72, textAlignVertical: 'top' }, props.style]} />;
}

export function Bubble({ who, mine, children, sub }: { who: string; mine: boolean; children: ReactNode; sub?: string }) {
  return (
    <View style={[cs.bubble, mine ? { backgroundColor: colors.primarySoft, alignSelf: 'flex-end' } : { backgroundColor: blush.bg, alignSelf: 'flex-start' }]}>
      <Text style={cs.small}>
        {who}
        {sub ? ` · ${sub}` : ''}
      </Text>
      {typeof children === 'string' ? <T variant="body">{children}</T> : children}
    </View>
  );
}

/** Honest one-line status after saving: where did it actually go? */
export function sentText(r: 'shared' | 'queued' | 'local' | 'error', partner: string, what = 'Sent') {
  return r === 'shared'
    ? `${what} to ${partner} ❤️`
    : r === 'queued'
      ? 'Saved on this phone. It will be sent when you are back online.'
      : r === 'local'
        ? 'Saved on this phone only. Link with your partner to share.'
        : 'Could not save. Please try again.';
}

export function Status({ text }: { text?: string }) {
  return text ? <Text style={[cs.small, { color: blush.text }]}>{text}</Text> : null;
}

export const cs = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  strong: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.ink },
  title: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  serif: { fontFamily: fonts.display, fontSize: 20, lineHeight: 27, color: colors.ink },
  label: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 0.6, color: blush.text },
  input: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1.5, borderColor: colors.hairline, paddingHorizontal: space(2), paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  bubble: { borderRadius: 16, padding: space(1.5), gap: 2, maxWidth: '92%' },
  card: { backgroundColor: blush.soft, borderWidth: 1, borderColor: blush.line },
  gRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 48 },
});
