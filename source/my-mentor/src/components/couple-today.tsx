// Couple Space "Today for us": our points, the daily question, love notes, the appreciation jar and today's rituals.
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { blush, Bubble, cs, Input, sentText, Status, useLang } from '@/components/couple-ui';
import { Pill, ProgressBar } from '@/components/kit';
import { Button, Card, Chip, T, tap } from '@/components/ui';
import type { CoupleSpace } from '@/lib/couple';
import { pick, RITUALS } from '@/lib/couple-content';
import {
  answerHistory,
  appreciationWeek,
  bothAnsweredDays,
  dailyQ,
  dqId,
  isAppreciation,
  isLoveNote,
  ourPoints,
  POINTS,
  prettyDate,
  questionFor,
  rewardState,
  ritualTickId,
  ritualWeek,
  UNLOCK_EVERY,
  unreadNotes,
} from '@/lib/couple-love';
import { NOTE_TEMPLATES, Q_CAT_LABEL, QUESTIONS } from '@/lib/couple-love-content';
import { dateKey } from '@/lib/metrics';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme/tokens';

const whoName = (s: CoupleSpace, author: string) => (author === s.me ? 'You' : s.partner);
const pendingNote = (p?: 'local' | 'queue') => (p === 'queue' ? 'waiting to send' : p === 'local' ? 'on this phone only' : undefined);

/* ---------------- Our points ---------------- */
export function PointsBar({ s, onRewards }: { s: CoupleSpace; onRewards: () => void }) {
  const lang = useLang();
  const [how, setHow] = useState(false);
  const p = ourPoints(s.items);
  const r = rewardState(p.total, s.items);
  const toClaim = r.list.filter((x) => !x.claimed).length;
  return (
    <Card style={[cs.card, { gap: 8 }]}>
      <View style={cs.row}>
        <Text style={{ fontSize: 22 }}>💞</Text>
        <View style={{ flex: 1 }}>
          <Text style={cs.label}>OUR POINTS{s.linked ? '' : ' · PREVIEW'}</Text>
          <T variant="title">{p.total} points together</T>
        </View>
        {toClaim ? (
          <Pressable onPress={onRewards} accessibilityRole="button" accessibilityLabel="Open rewards">
            <Pill label={`🎁 ${toClaim} to claim`} tone="gold" />
          </Pressable>
        ) : null}
      </View>
      <View style={cs.row}>
        <ProgressBar value={r.progress} color={blush.text} track={blush.line} />
      </View>
      <Pressable onPress={() => setHow(!how)} accessibilityRole="button" accessibilityState={{ expanded: how }}>
        <Text style={cs.small}>
          {r.toNext} more to unlock {r.next.emoji} {pick(r.next.t, lang)} · {how ? 'hide' : 'how points work'}
        </Text>
      </Pressable>
      {how ? (
        <T variant="caption">
          Counted only from what you both actually record: answer the daily question +{POINTS.answer} (both answered +{POINTS.bothAnswered}), love note +{POINTS.note}, appreciation +{POINTS.appreciation} (up to 3 a day each), ritual done +{POINTS.ritual}, Sunday review +{POINTS.review}, date done +{POINTS.date}. Every {UNLOCK_EVERY} points unlocks the next reward. No money, nothing to buy, no scores between you.
        </T>
      ) : null}
    </Card>
  );
}

/* ---------------- Daily question ---------------- */
export function DailyQuestion({ s }: { s: CoupleSpace }) {
  const lang = useLang();
  const today = dateKey();
  const q = questionFor(today);
  const st = dailyQ(s.items, s.me, today);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState<string>();
  const [past, setPast] = useState(false);
  const both = bothAnsweredDays(s.items);
  const reveal = st.status === 'reveal';
  useEffect(() => {
    if (reveal && s.prefs.revealSeen !== today) s.setPrefs({ revealSeen: today });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, today]);

  const save = async () => {
    const answer = text.trim();
    if (!answer) return;
    tap('success');
    const r = await s.send('reflection', { type: 'daily_q', date: today, qid: q.id, answer }, dqId(s.me, today));
    setMsg(sentText(r, s.partner, 'Answer shared with'));
    if (r !== 'error') {
      setText('');
      setEdit(false);
    }
  };
  const history = past ? answerHistory(s.items, s.me, today) : [];
  return (
    <Card style={[cs.card, { gap: 10 }]}>
      <Text style={cs.label}>TODAY'S QUESTION FOR US · {pick(Q_CAT_LABEL[q.cat], lang).toUpperCase()}</Text>
      <Text style={cs.serif}>{pick(q.q, lang)}</Text>
      {st.status === 'answer' || edit ? (
        <>
          {st.partnerAnswered && !st.mine ? <Pill label={`🔒 ${s.partner} has answered. Answer to see theirs.`} tone="gold" /> : null}
          <Input value={text} onChangeText={setText} placeholder="Your answer (only you two will see it)" multiline maxLength={500} accessibilityLabel="Your answer" />
          <View style={cs.row}>
            <Button compact label={edit ? 'Save answer' : 'Answer'} disabled={!text.trim()} onPress={save} />
            {edit ? <Button compact kind="ghost" label="Cancel" onPress={() => setEdit(false)} /> : null}
          </View>
        </>
      ) : (
        <>
          <Bubble who="You" mine sub={pendingNote(st.mine?.pending)}>{String(st.mine?.data.answer ?? '')}</Bubble>
          {reveal && st.theirs ? (
            <Bubble who={s.partner} mine={false}>{String(st.theirs.data.answer ?? '')}</Bubble>
          ) : (
            <T variant="caption">{s.linked ? `Waiting for ${s.partner}. Their answer opens here once they answer.` : 'Link with your partner so they can answer too.'}</T>
          )}
          <Button
            compact
            kind="ghost"
            label="Edit my answer"
            onPress={() => {
              setText(String(st.mine?.data.answer ?? ''));
              setEdit(true);
            }}
          />
        </>
      )}
      <Status text={msg} />
      <View style={[cs.row, { justifyContent: 'space-between' }]}>
        <Text style={cs.small}>Both answered on {both} day{both === 1 ? '' : 's'}</Text>
        {both ? <Button compact kind="ghost" label={past ? 'Hide earlier' : 'Earlier answers'} onPress={() => setPast(!past)} /> : null}
      </View>
      {history.map((h) => {
        const qq = QUESTIONS.find((x) => x.id === h.qid);
        return (
          <View key={h.date} style={{ gap: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: blush.line }}>
            <Text style={cs.small}>{prettyDate(h.date)}</Text>
            {qq ? <Text style={cs.strong}>{pick(qq.q, lang)}</Text> : null}
            <Bubble who="You" mine>{h.mine}</Bubble>
            <Bubble who={s.partner} mine={false}>{h.theirs}</Bubble>
          </View>
        );
      })}
    </Card>
  );
}

/* ---------------- Love notes ---------------- */
export function LoveNotes({ s }: { s: CoupleSpace }) {
  const lang = useLang();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string>();
  const [seenBefore] = useState(s.prefs.notesSeenAt);
  const unreadNow = unreadNotes(s.items, s.me, s.prefs.notesSeenAt);
  const newIds = new Set(unreadNotes(s.items, s.me, seenBefore).map((n) => n.id));
  // Opening this screen counts as reading them (the "New" mark stays until you leave).
  useEffect(() => {
    if (unreadNow.length) s.setPrefs({ notesSeenAt: new Date().toISOString() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadNow.length]);
  const send = async (t: string) => {
    if (!t.trim()) return;
    tap('success');
    const r = await s.send('note', { type: 'love', text: t.trim() });
    setMsg(sentText(r, s.partner));
    if (r !== 'error') setText('');
  };
  const notes = s.items.filter(isLoveNote).slice(0, 6);
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>LOVE NOTES 💌</Text>
      <View style={cs.wrap}>
        {NOTE_TEMPLATES.map((n) => (
          <Chip key={n.id} label={pick(n.t, lang)} onPress={() => send(pick(n.t, lang))} />
        ))}
      </View>
      <View style={cs.row}>
        <Input value={text} onChangeText={setText} placeholder={`A few words for ${s.partner}…`} maxLength={300} style={{ flex: 1 }} accessibilityLabel="Love note" />
        <Button compact label="Send" disabled={!text.trim()} onPress={() => send(text)} />
      </View>
      <Status text={msg} />
      {notes.map((n) => (
        <Bubble key={n.id} who={whoName(s, n.author)} mine={n.author === s.me} sub={newIds.has(n.id) ? 'new ❤️' : pendingNote(n.pending) ?? prettyDate(n.createdAt.slice(0, 10))}>
          {String(n.data.text)}
        </Bubble>
      ))}
    </Card>
  );
}

/* ---------------- Appreciation jar ---------------- */
export function AppreciationJar({ s }: { s: CoupleSpace }) {
  const today = dateKey();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string>();
  const [all, setAll] = useState(false);
  const w = appreciationWeek(s.items, s.me, today);
  const list = s.items.filter(isAppreciation).slice(0, all ? 20 : 3);
  const add = async () => {
    if (!text.trim()) return;
    tap('success');
    const r = await s.send('gratitude', { text: text.trim() });
    setMsg(sentText(r, s.partner, 'Added to the jar and sent'));
    if (r !== 'error') setText('');
  };
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>APPRECIATION JAR 🫙</Text>
      <View style={cs.row}>
        <Jar label="You, this week" n={w.mine} />
        <Jar label={`${s.partner}, this week`} n={w.theirs} />
      </View>
      <T variant="caption">Happy couples tend to share about five warm moments for every hard one (John Gottman's research). Be specific. This is a jar, not a contest.</T>
      <Input value={text} onChangeText={setText} placeholder={`I appreciated when you…`} multiline maxLength={400} accessibilityLabel="Appreciation" />
      <Button compact label="Add to our jar" disabled={!text.trim()} onPress={add} />
      <Status text={msg} />
      {list.map((g) => (
        <Bubble key={g.id} who={whoName(s, g.author)} mine={g.author === s.me} sub={pendingNote(g.pending) ?? prettyDate(g.createdAt.slice(0, 10))}>
          {String(g.data.text)}
        </Bubble>
      ))}
      {s.items.filter(isAppreciation).length > 3 ? <Button compact kind="ghost" label={all ? 'Show less' : 'Read the jar'} onPress={() => setAll(!all)} /> : null}
    </Card>
  );
}
function Jar({ label, n }: { label: string; n: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: blush.bg, borderRadius: 16, padding: space(1.5), alignItems: 'center', gap: 2 }}>
      <Text style={{ fontSize: 18 }} accessibilityElementsHidden>{n ? '💛'.repeat(Math.min(n, 5)) : '🫙'}</Text>
      <T variant="title">{n}</T>
      <Text style={cs.small} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/* ---------------- Rituals today ---------------- */
const SUGGESTED = ['greet', 'tea', 'bless'];
export function RitualsToday({ s }: { s: CoupleSpace }) {
  const { state, dispatch } = useStore();
  const lang = useLang();
  const today = dateKey();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string>();
  const adopted = new Set(
    Object.values(state.collections.journal_entries ?? {})
      .filter((r) => !r.deletedAt && String(r.id).startsWith('ritual:'))
      .map((r) => String(r.id).slice(7)),
  );
  const ids = adopted.size ? RITUALS.filter((r) => adopted.has(r.id)).map((r) => r.id) : SUGGESTED;
  const wk = ritualWeek(s.items, ids, today, s.me);
  const toggle = async (id: string) => {
    const t = wk.todayBy[id];
    tap('success');
    if (t.mine) await s.remove(t.mine.id);
    else {
      const r = await s.send('ritual', { type: 'ritual_done', ritualId: id, date: today }, ritualTickId(id, today, s.me));
      if (r !== 'shared') setMsg(sentText(r, s.partner));
    }
  };
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>OUR RITUALS · DID WE DO IT TODAY?</Text>
      {!adopted.size ? <T variant="caption">Three to start with. Choose your own under "All rituals".</T> : null}
      {ids.map((id) => {
        const r = RITUALS.find((x) => x.id === id)!;
        const t = wk.todayBy[id];
        const done = !!(t.mine || t.theirs);
        return (
          <View key={id} style={[cs.gRow, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1, minWidth: 150, gap: 4 }}>
              <Text style={cs.strong}>{pick(r.title, lang)}</Text>
              <View style={[cs.row, { gap: 5 }]} accessibilityLabel={`Done ${wk.grid[id].filter(Boolean).length} of the last 7 days`}>
                {wk.grid[id].map((d, k) => (
                  <View key={wk.days[k]} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: d ? blush.text : blush.line }} />
                ))}
                <Text style={cs.small}> 7 days</Text>
              </View>
            </View>
            {t.mine ? (
              <Button compact kind="soft" label="Done ✓ (undo)" onPress={() => toggle(id)} />
            ) : done ? (
              <Pill label={`Done ✓ by ${s.partner}`} tone="sage" />
            ) : (
              <Button compact label="We did it" onPress={() => toggle(id)} />
            )}
          </View>
        );
      })}
      <Status text={msg} />
      <Button compact kind="ghost" label={open ? 'Hide all rituals' : 'All rituals'} onPress={() => setOpen(!open)} />
      {open
        ? RITUALS.map((r) => {
            const on = adopted.has(r.id);
            return (
              <View key={r.id} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
                <View style={cs.row}>
                  <Text style={[cs.title, { flex: 1 }]}>{pick(r.title, lang)}</Text>
                  {on ? <Pill label="Ours" tone="sage" /> : null}
                </View>
                <Text style={cs.small}>{r.when}</Text>
                <T variant="body">{r.how}</T>
                <Button
                  compact
                  kind={on ? 'ghost' : 'soft'}
                  label={on ? 'Remove from our rituals' : 'Make this ours'}
                  onPress={() =>
                    on
                      ? dispatch({ type: 'col/del', table: 'journal_entries', id: `ritual:${r.id}` })
                      : dispatch({ type: 'col/put', table: 'journal_entries', row: { id: `ritual:${r.id}`, kind: 'ritual', adopted: true } })
                  }
                />
              </View>
            );
          })
        : null}
    </Card>
  );
}
