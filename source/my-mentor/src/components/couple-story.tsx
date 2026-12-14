// Couple Space "Our story": special dates with a countdown, memories and finished dates, shared dreams (goals that both
// agree to), the monthly reflection, and the sharing controls.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { blush, Bubble, cs, Input, sentText, Status } from '@/components/couple-ui';
import { Pill } from '@/components/kit';
import { Button, Card, T, tap } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { agreements, type CoupleSpace } from '@/lib/couple';
import { parseDayMonth, parseDayMonthYear, prettyDate, specialDates, storyTimeline } from '@/lib/couple-love';
import { dateKey } from '@/lib/metrics';
import { colors } from '@/theme/tokens';

export function StoryTab({ s }: { s: CoupleSpace }) {
  return (
    <View style={{ gap: 12 }}>
      <SpecialDates s={s} />
      <Memories s={s} />
      <SharedDreams s={s} />
      <MonthlyReflection s={s} />
      {s.linked ? <SharingControls s={s} /> : null}
    </View>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mdLabel = (md: string) => `${Number(md.slice(3))} ${MONTHS[Number(md.slice(0, 2)) - 1]}`;

function SpecialDates({ s }: { s: CoupleSpace }) {
  const today = dateKey();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState('');
  const [msg, setMsg] = useState<string>();
  const md = parseDayMonth(day);
  const list = specialDates(s.items, today);
  const add = async () => {
    if (!md || !title.trim()) return;
    tap('success');
    const r = await s.send('milestone', { type: 'special', title: title.trim(), md });
    setMsg(sentText(r, s.partner, 'Shared with'));
    if (r !== 'error') {
      setTitle('');
      setDay('');
    }
  };
  return (
    <Card style={[cs.card, { gap: 10 }]}>
      <Text style={cs.label}>OUR SPECIAL DATES 🎉</Text>
      {list.map((d) => (
        <View key={d.item.id} style={cs.gRow}>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={cs.strong}>{d.title}</Text>
            <Text style={cs.small}>{mdLabel(d.md)}</Text>
          </View>
          <Pill label={d.inDays === 0 ? 'Today ❤️' : d.inDays === 1 ? 'Tomorrow' : `in ${d.inDays} days`} tone={d.inDays <= 7 ? 'gold' : 'sand'} />
          {d.item.author === s.me ? <Button compact kind="ghost" label="Remove" onPress={() => s.remove(d.item.id)} /> : null}
        </View>
      ))}
      {!list.length ? <T variant="caption">Add your anniversary, birthdays, the day you met.</T> : null}
      <Input value={title} onChangeText={setTitle} placeholder="e.g. Our anniversary" maxLength={80} accessibilityLabel="Special date name" />
      <View style={cs.row}>
        <Input value={day} onChangeText={setDay} placeholder="Day-month, e.g. 14-02" maxLength={5} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} accessibilityLabel="Day and month" />
        <Button compact label="Add" disabled={!md || !title.trim()} onPress={add} />
      </View>
      {day.trim() && !md ? <Text style={cs.small}>Write the day first, then the month: 14-02.</Text> : null}
      <Status text={msg} />
    </Card>
  );
}

function Memories({ s }: { s: CoupleSpace }) {
  const today = dateKey();
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [all, setAll] = useState(false);
  const [msg, setMsg] = useState<string>();
  const date = when.trim() ? parseDayMonthYear(when) : today;
  const line = storyTimeline(s.items);
  const add = async () => {
    if (!title.trim() || !date) return;
    tap('success');
    const r = await s.send('milestone', { title: title.trim(), date });
    setMsg(sentText(r, s.partner, 'Added to our story and shared with'));
    if (r !== 'error') {
      setTitle('');
      setWhen('');
    }
  };
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>OUR STORY 📖</Text>
      <Input value={title} onChangeText={setTitle} placeholder="A moment worth keeping" maxLength={140} accessibilityLabel="Memory" />
      <View style={cs.row}>
        <Input value={when} onChangeText={setWhen} placeholder="Date (blank = today), e.g. 10-02-2015" maxLength={10} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} accessibilityLabel="Memory date" />
        <Button compact label="Add" disabled={!title.trim() || !date} onPress={add} />
      </View>
      <Status text={msg} />
      {line.slice(0, all ? 40 : 6).map((m) => (
        <View key={m.id} style={[cs.gRow, { borderLeftWidth: 2, borderLeftColor: blush.line, paddingLeft: 10 }]}>
          <Text style={{ fontSize: 18 }}>{m.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={cs.strong}>{m.title}</Text>
            <Text style={cs.small}>
              {prettyDate(m.date)} {m.date.slice(0, 4)} · {m.author === s.me ? 'you' : s.partner}
            </Text>
          </View>
          {m.item && m.item.author === s.me ? <Button compact kind="ghost" label="Remove" onPress={() => s.remove(m.id)} /> : null}
        </View>
      ))}
      {line.length > 6 ? <Button compact kind="ghost" label={all ? 'Show less' : `All ${line.length} moments`} onPress={() => setAll(!all)} /> : null}
    </Card>
  );
}

function SharedDreams({ s }: { s: CoupleSpace }) {
  const [goal, setGoal] = useState('');
  const goals = agreements(s.items, 'goal');
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>OUR SHARED DREAMS</Text>
      <T variant="caption">A dream becomes shared only when the other person agrees.</T>
      <View style={cs.row}>
        <Input value={goal} onChangeText={setGoal} placeholder="e.g. A weekend away before March" maxLength={140} style={{ flex: 1 }} />
        <Button compact kind="soft" label="Propose" disabled={!goal.trim()} onPress={async () => { if ((await s.send('goal', { title: goal.trim() })) !== 'error') setGoal(''); }} />
      </View>
      {goals.map(({ item, active, agreeId }) => {
        const mineG = item.author === s.me;
        const done = !!item.data.done;
        return (
          <View key={item.id} style={cs.gRow}>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={[cs.strong, done && { textDecorationLine: 'line-through', color: colors.muted }]}>{String(item.data.title)}</Text>
              <Text style={cs.small}>
                {mineG ? 'You proposed' : `${s.partner} proposed`} · {active ? 'shared' : 'waiting for agreement'}
              </Text>
            </View>
            {!active && !mineG ? <Button compact label="Agree" onPress={() => s.send('goal_agree', { ref: item.id })} /> : null}
            {active && mineG ? <Button compact kind="soft" label={done ? 'Reopen' : 'Done'} onPress={() => s.send('goal', { ...item.data, done: !done }, item.id)} /> : null}
            {active && !mineG && agreeId ? <Button compact kind="ghost" label="Withdraw" onPress={() => s.remove(agreeId)} /> : null}
            {mineG ? <Button compact kind="ghost" label="Remove" onPress={() => s.remove(item.id)} /> : null}
          </View>
        );
      })}
    </Card>
  );
}

function MonthlyReflection({ s }: { s: CoupleSpace }) {
  const month = dateKey().slice(0, 7);
  const [refl, setRefl] = useState({ good: '', grow: '', next: '' });
  const [open, setOpen] = useState(false);
  const isRefl = (i: (typeof s.items)[number]) => i.kind === 'reflection' && !i.data.type && i.data.month === month;
  const mine = s.items.find((i) => isRefl(i) && i.author === s.me);
  const theirs = s.items.find((i) => isRefl(i) && i.author !== s.me);
  return (
    <Card style={{ gap: 10 }}>
      <View style={cs.row}>
        <Text style={[cs.label, { flex: 1 }]}>MONTHLY REFLECTION</Text>
        <Pill label={month} tone="sand" />
      </View>
      {mine ? (
        <Pill label="Your reflection is saved ✓" tone="sage" />
      ) : open ? (
        <>
          <Input value={refl.good} onChangeText={(v) => setRefl({ ...refl, good: v })} placeholder="What went well between us this month" maxLength={300} />
          <Input value={refl.grow} onChangeText={(v) => setRefl({ ...refl, grow: v })} placeholder="Where I'd like us to grow" maxLength={300} />
          <Input value={refl.next} onChangeText={(v) => setRefl({ ...refl, next: v })} placeholder="One thing I'll do next month" maxLength={300} />
          <Button label="Save reflection" disabled={!refl.good.trim() && !refl.grow.trim() && !refl.next.trim()} onPress={() => s.send('reflection', { month, ...refl })} />
        </>
      ) : (
        <Button compact kind="soft" label="Write this month's reflection" onPress={() => setOpen(true)} />
      )}
      {mine ? <Bubble who="You" mine>{`Went well: ${String(mine.data.good || '—')}\nGrow: ${String(mine.data.grow || '—')}\nNext: ${String(mine.data.next || '—')}`}</Bubble> : null}
      {theirs ? <Bubble who={s.partner} mine={false}>{`Went well: ${String(theirs.data.good || '—')}\nGrow: ${String(theirs.data.grow || '—')}\nNext: ${String(theirs.data.next || '—')}`}</Bubble> : null}
    </Card>
  );
}

const LABEL: Record<string, string> = { daily_q: 'answer', love: 'love note', push: 'push', date_plan: 'date plan', date_done: 'date memory', ritual_done: 'ritual', sunday_review: 'Sunday review', reward: 'reward claim', special: 'special date', daily_summary: 'daily summary' };
function SharingControls({ s }: { s: CoupleSpace }) {
  const [open, setOpen] = useState(false);
  const mineAll = s.items.filter((i) => i.author === s.me && !i.pending);
  return (
    <Card tone="sand" style={{ gap: 10 }}>
      <Text style={cs.label}>SHARING CONTROLS</Text>
      <T variant="body">
        You have shared {mineAll.length} item{mineAll.length === 1 ? '' : 's'}. Remove any of them and {s.partner} can no longer see it.
      </T>
      <Button compact kind="ghost" label={open ? 'Hide my items' : 'See my items'} onPress={() => setOpen(!open)} />
      {open
        ? mineAll.slice(0, 40).map((i) => (
            <View key={i.id} style={cs.gRow}>
              <View style={{ flex: 1 }}>
                <Text style={cs.strong} numberOfLines={1}>
                  {LABEL[String(i.data.type)] ?? i.kind}: {String(i.data.text ?? i.data.answer ?? i.data.title ?? i.data.best ?? i.data.high ?? i.data.good ?? i.data.date ?? '')}
                </Text>
                <Text style={cs.small}>{i.createdAt.slice(0, 10)}</Text>
              </View>
              <Button compact kind="ghost" label="Unshare" onPress={() => s.remove(i.id)} />
            </View>
          ))
        : null}
      <Button
        kind="firm"
        label="End the link"
        onPress={async () => {
          if (await confirmAction('End the link?', 'Everything shared will disappear for both of you. You can link again later with a new code.', 'End link')) s.c.end();
        }}
      />
    </Card>
  );
}
