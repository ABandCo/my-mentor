// One small Couple Space card for Home: today's question status (answer / waiting / reveal), the newest unread love
// note, and a one-tap note. Renders nothing when Couple Space is off, when the person hid it, or when nothing is new.
//
// Usage on Home:  <CoupleHomeCard />            (or <CoupleHomeCard enabled={coupleModuleOn} />)
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { blush, cs, sentText, useLang } from '@/components/couple-ui';
import { Button, Card, Chip, tap } from '@/components/ui';
import { useCoupleSpace } from '@/lib/couple';
import { pick } from '@/lib/couple-content';
import { homeCardState, questionFor } from '@/lib/couple-love';
import { NOTE_TEMPLATES } from '@/lib/couple-love-content';
import { dateKey } from '@/lib/metrics';

export type CoupleHomeCardProps = {
  /** Pass false when the person has turned Couple Space off (e.g. a module switch). Defaults to on. */
  enabled?: boolean;
};

export function CoupleHomeCard({ enabled = true }: CoupleHomeCardProps) {
  if (!enabled) return null;
  return <Inner />;
}

function Inner() {
  const s = useCoupleSpace();
  const lang = useLang();
  const today = dateKey();
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState<string>();
  if (!s.prefs.homeCard || s.c.loading) return null;
  const st = homeCardState(s.items, s.me, today, s.prefs);
  if (!st.show && !msg) return null;
  const open = () => router.push('/couple');
  const note = st.unread[0];
  const send = async (text: string) => {
    tap('success');
    const r = await s.send('note', { type: 'love', text });
    setPicking(false);
    setMsg(sentText(r, s.partner));
  };
  const qLine =
    st.q.status === 'answer'
      ? st.q.partnerAnswered
        ? `${s.partner} answered today's question. Answer to see theirs 🔒`
        : `Today's question: ${pick(questionFor(today).q, lang)}`
      : st.q.status === 'waiting'
        ? s.linked
          ? `You answered. Waiting for ${s.partner}…`
          : 'You answered. Link with your partner so they can answer too.'
        : st.revealPending
          ? `You both answered. See ${s.partner}'s answer ❤️`
          : '';
  return (
    <Card style={[cs.card, { gap: 8 }]}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open Couple Space" style={{ gap: 6 }}>
        <Text style={cs.label}>💞 US TODAY</Text>
        {qLine ? <Text style={cs.strong} numberOfLines={3}>{qLine}</Text> : null}
        {note ? (
          <View style={{ backgroundColor: blush.bg, borderRadius: 14, padding: 10, gap: 2 }}>
            <Text style={cs.small}>
              New note from {s.partner}
              {st.unread.length > 1 ? ` (+${st.unread.length - 1} more)` : ''}
            </Text>
            <Text style={cs.strong} numberOfLines={3}>
              {String(note.data.text)}
            </Text>
          </View>
        ) : null}
      </Pressable>
      {picking ? (
        <View style={cs.wrap}>
          {NOTE_TEMPLATES.slice(0, 4).map((n) => (
            <Chip key={n.id} label={pick(n.t, lang)} onPress={() => send(pick(n.t, lang))} />
          ))}
        </View>
      ) : (
        <View style={cs.row}>
          <Button compact label={st.q.status === 'answer' ? 'Answer' : st.revealPending ? 'See answers' : 'Open'} onPress={open} />
          <Button compact kind="soft" label="Send a note" onPress={() => setPicking(true)} />
          {note ? <Button compact kind="ghost" label="Got it ❤️" onPress={() => s.setPrefs({ notesSeenAt: new Date().toISOString() })} /> : null}
        </View>
      )}
      {msg ? <Text style={[cs.small, { color: blush.text }]}>{msg}</Text> : null}
    </Card>
  );
}
