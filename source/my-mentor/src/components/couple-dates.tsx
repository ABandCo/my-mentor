// Couple Space "Dates & Sunday": the Sunday review together, the date jar (pick, plan, mark done with a memory) and
// the rewards that "Our points" unlock. Nothing here costs money or buys anything.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { blush, Bubble, cs, Input, sentText, Status, useLang } from '@/components/couple-ui';
import { Pill, ProgressBar } from '@/components/kit';
import { Button, Card, Chip, T, tap } from '@/components/ui';
import type { CoupleSpace } from '@/lib/couple';
import { pick } from '@/lib/couple-content';
import {
  chooserFor,
  datePlans,
  drawDate,
  isSunday,
  legacyWeekKey,
  ourPoints,
  prettyDate,
  quickDays,
  reviewId,
  reviewsFor,
  reviewWeek,
  rewardId,
  rewardState,
  UNLOCK_EVERY,
} from '@/lib/couple-love';
import { DATE_IDEAS, type DateIdea, UNLOCKS } from '@/lib/couple-love-content';
import { dateKey } from '@/lib/metrics';
import { colors } from '@/theme/tokens';

type Draft = { title: string; ideaId?: string; when: string; time: string; reward?: number };
const TIMES = ['Morning', 'Afternoon', '7 PM', '8 PM', '9 PM'];
const COST: Record<DateIdea['cost'], string> = { free: 'Free', low: 'Low cost', treat: 'A treat' };

export function DatesTab({ s }: { s: CoupleSpace }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  return (
    <View style={{ gap: 12 }}>
      <SundayReview s={s} />
      <DateJar s={s} draft={draft} setDraft={setDraft} />
      <Rewards s={s} onPlan={(d) => setDraft(d)} />
    </View>
  );
}

/* ---------------- Plan form (shared by the jar, rewards and the review) ---------------- */
function PlanForm({ s, draft, setDraft, onSaved }: { s: CoupleSpace; draft: Draft; setDraft: (d: Draft | null) => void; onSaved: (msg: string) => void }) {
  const today = dateKey();
  const save = async () => {
    tap('success');
    const r = await s.send('ritual', { type: 'date_plan', title: draft.title.trim(), ideaId: draft.ideaId, when: draft.when, time: draft.time, reward: draft.reward });
    onSaved(sentText(r, s.partner, 'Plan shared with'));
    if (r !== 'error') setDraft(null);
  };
  return (
    <View style={{ gap: 8, backgroundColor: blush.bg, borderRadius: 16, padding: 12 }}>
      <Input value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} placeholder="What will we do?" maxLength={120} accessibilityLabel="Date plan" />
      <View style={cs.wrap}>
        {quickDays(today).map((d) => (
          <Chip key={d.date} label={`${d.label} · ${prettyDate(d.date).slice(4)}`} selected={draft.when === d.date} onPress={() => setDraft({ ...draft, when: d.date })} />
        ))}
      </View>
      <View style={cs.wrap}>
        {TIMES.map((t) => (
          <Chip key={t} label={t} selected={draft.time === t} onPress={() => setDraft({ ...draft, time: draft.time === t ? '' : t })} />
        ))}
      </View>
      <View style={cs.row}>
        <Button compact label="Save our plan" disabled={!draft.title.trim()} onPress={save} />
        <Button compact kind="ghost" label="Cancel" onPress={() => setDraft(null)} />
      </View>
    </View>
  );
}

/* ---------------- Sunday review ---------------- */
const STEPS = [
  { key: 'best', q: 'The best moment of our week', ph: 'Our best moment was…' },
  { key: 'helped', q: 'One thing your partner did that helped you', ph: 'It helped me when you…' },
  { key: 'need', q: 'One thing I need next week', ph: 'Next week I would love…' },
  { key: 'plan', q: 'Our date this week: when?', ph: '' },
  { key: 'appreciation', q: 'One appreciation, said out loud', ph: 'I appreciate you for…' },
] as const;
type RevKey = (typeof STEPS)[number]['key'];

function SundayReview({ s }: { s: CoupleSpace }) {
  const today = dateKey();
  const wk = reviewWeek(today);
  const { mine, theirs } = reviewsFor(s.items, s.me, wk);
  const legacy = s.items.find((i) => i.kind === 'checkin' && !i.data.type && i.data.week === legacyWeekKey(today) && i.author !== s.me);
  const [step, setStep] = useState(-1);
  const [ans, setAns] = useState<Record<RevKey, string>>({ best: '', helped: '', need: '', plan: '', appreciation: '' });
  const [plan, setPlan] = useState<{ when: string; time: string }>({ when: '', time: '' });
  const [msg, setMsg] = useState<string>();
  const upcoming = datePlans(s.items).upcoming.filter((p) => p.when && p.when >= today);

  const finish = async () => {
    tap('success');
    const p = plan.when ? { when: plan.when, time: plan.time, title: ans.plan.trim() || 'Our weekly date' } : null;
    const r = await s.send('checkin', { type: 'sunday_review', week: wk, best: ans.best.trim(), helped: ans.helped.trim(), need: ans.need.trim(), appreciation: ans.appreciation.trim(), plan: p }, reviewId(s.me, wk));
    if (r !== 'error' && p) await s.send('ritual', { type: 'date_plan', title: p.title, when: p.when, time: p.time, from: 'review' });
    if (r !== 'error' && ans.appreciation.trim()) await s.send('gratitude', { text: ans.appreciation.trim(), from: 'review' });
    setMsg(sentText(r, s.partner, 'Review shared with'));
    if (r !== 'error') setStep(-1);
  };

  const Show = ({ who, d, mineR }: { who: string; d: Record<string, unknown>; mineR: boolean }) => {
    const p = d.plan as { when?: string; time?: string; title?: string } | null;
    return (
      <Bubble who={who} mine={mineR}>
        <T variant="body">
          {d.best ? `Best: ${String(d.best)}\n` : ''}
          {d.helped ? `Helped: ${String(d.helped)}\n` : ''}
          {d.need ? `Needs: ${String(d.need)}\n` : ''}
          {p?.when ? `Date: ${p.title ?? ''} · ${prettyDate(p.when)} ${p.time ?? ''}\n` : ''}
          {d.appreciation ? `Appreciation: ${String(d.appreciation)}` : ''}
        </T>
      </Bubble>
    );
  };

  return (
    <Card style={[cs.card, { gap: 10 }]}>
      <View style={cs.row}>
        <Text style={[cs.label, { flex: 1 }]}>SUNDAY REVIEW · 10 MINUTES TOGETHER</Text>
        <Pill label={prettyDate(wk)} tone="sand" />
      </View>
      {mine ? (
        <Pill label="Your review is saved ✓" tone="sage" />
      ) : step < 0 ? (
        <>
          <T variant="body">{isSunday(today) ? 'It is Sunday. Sit side by side, phones down except this one, and go through five short steps together.' : 'Best done together on Sunday: five short steps, about ten minutes.'}</T>
          <Button label="Start together" onPress={() => setStep(0)} />
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <View style={cs.row}>
            <ProgressBar value={(step + 1) / STEPS.length} color={blush.text} track={blush.line} />
            <Text style={cs.small}>
              {step + 1}/{STEPS.length}
            </Text>
          </View>
          <T variant="title">{STEPS[step].key === 'helped' ? `One thing ${s.partner} did that helped you` : STEPS[step].q}</T>
          {STEPS[step].key === 'plan' ? (
            <>
              {upcoming.length ? <T variant="caption">Already planned: {upcoming.map((p) => `${p.title} (${prettyDate(p.when)})`).join(', ')}</T> : null}
              <Input value={ans.plan} onChangeText={(t) => setAns({ ...ans, plan: t })} placeholder="What (optional): tea on the terrace…" maxLength={120} />
              <View style={cs.wrap}>
                {quickDays(today).map((d) => (
                  <Chip key={d.date} label={`${d.label} · ${prettyDate(d.date).slice(4)}`} selected={plan.when === d.date} onPress={() => setPlan({ ...plan, when: plan.when === d.date ? '' : d.date })} />
                ))}
              </View>
              <View style={cs.wrap}>
                {TIMES.map((t) => (
                  <Chip key={t} label={t} selected={plan.time === t} onPress={() => setPlan({ ...plan, time: plan.time === t ? '' : t })} />
                ))}
              </View>
            </>
          ) : (
            <Input value={ans[STEPS[step].key]} onChangeText={(t) => setAns({ ...ans, [STEPS[step].key]: t })} placeholder={STEPS[step].ph} multiline maxLength={300} />
          )}
          <View style={cs.row}>
            <Button compact kind="ghost" label={step === 0 ? 'Close' : 'Back'} onPress={() => setStep(step - 1)} />
            {step < STEPS.length - 1 ? (
              <Button compact label="Next" onPress={() => setStep(step + 1)} />
            ) : (
              <Button compact label="Save our review" disabled={!Object.values(ans).some((v) => v.trim()) && !plan.when} onPress={finish} />
            )}
          </View>
        </View>
      )}
      <Status text={msg} />
      {mine ? <Show who="You" d={mine.data} mineR /> : null}
      {theirs ? <Show who={s.partner} d={theirs.data} mineR={false} /> : s.linked ? <T variant="caption">{s.partner} has not saved this week's review yet.</T> : null}
      {legacy ? (
        <Bubble who={`${s.partner} (weekly check-in)`} mine={false}>
          {`Best: ${String(legacy.data.high ?? '—')}\nHard: ${String(legacy.data.hard ?? '—')}\nNeeds: ${String(legacy.data.need ?? '—')}`}
        </Bubble>
      ) : null}
    </Card>
  );
}

/* ---------------- Date jar ---------------- */
function DateJar({ s, draft, setDraft }: { s: CoupleSpace; draft: Draft | null; setDraft: (d: Draft | null) => void }) {
  const lang = useLang();
  const today = dateKey();
  const [drawn, setDrawn] = useState<DateIdea | null>(null);
  const [doneFor, setDoneFor] = useState<string | null>(null);
  const [memory, setMemory] = useState('');
  const [browse, setBrowse] = useState(false);
  const [msg, setMsg] = useState<string>();
  const plans = datePlans(s.items);
  const planIdea = (d: DateIdea) => {
    setDraft({ title: pick(d.t, lang), ideaId: d.id, when: '', time: '' });
    setDrawn(null);
  };
  const markDone = async (ref: string) => {
    tap('success');
    const r = await s.send('ritual', { type: 'date_done', ref, memory: memory.trim(), date: today });
    setMsg(sentText(r, s.partner, 'Memory shared with'));
    if (r !== 'error') {
      setDoneFor(null);
      setMemory('');
    }
  };
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>OUR DATE JAR 🫙</Text>
      {draft ? (
        <PlanForm s={s} draft={draft} setDraft={setDraft} onSaved={setMsg} />
      ) : drawn ? (
        <View style={{ gap: 8, backgroundColor: blush.bg, borderRadius: 16, padding: 12 }}>
          <Text style={cs.serif}>
            {drawn.emoji} {pick(drawn.t, lang)}
          </Text>
          <View style={cs.row}>
            <Pill label={drawn.where === 'home' ? 'At home' : 'Going out'} tone="sand" />
            <Pill label={COST[drawn.cost]} tone="sand" />
          </View>
          <View style={cs.row}>
            <Button compact label="Plan it" onPress={() => planIdea(drawn)} />
            <Button compact kind="soft" label="Another" onPress={() => setDrawn(drawDate(s.items, drawn.id))} />
          </View>
        </View>
      ) : (
        <View style={cs.row}>
          <Button label="🎲 Pick one for us" onPress={() => { tap(); setDrawn(drawDate(s.items)); }} />
          <Button compact kind="ghost" label="Our own idea" onPress={() => setDraft({ title: '', when: '', time: '' })} />
        </View>
      )}
      <Status text={msg} />

      {plans.upcoming.map((p) => (
        <View key={p.item.id} style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <View style={cs.gRow}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Text style={cs.strong}>{p.title}</Text>
              <Text style={cs.small}>
                {p.when ? prettyDate(p.when) : 'Date not set'} {p.time} · planned by {p.item.author === s.me ? 'you' : s.partner}
                {p.item.pending ? ` · ${p.item.pending === 'queue' ? 'waiting to send' : 'on this phone only'}` : ''}
              </Text>
            </View>
            <Button compact label="We did it ❤️" onPress={() => setDoneFor(doneFor === p.item.id ? null : p.item.id)} />
            {p.item.author === s.me ? <Button compact kind="ghost" label="Remove" onPress={() => s.remove(p.item.id)} /> : null}
          </View>
          {doneFor === p.item.id ? (
            <View style={cs.row}>
              <Input value={memory} onChangeText={setMemory} placeholder="One line to remember it by" maxLength={200} style={{ flex: 1 }} />
              <Button compact label="Save" onPress={() => markDone(p.item.id)} />
            </View>
          ) : null}
        </View>
      ))}
      {plans.done.slice(0, 3).map((p) => (
        <View key={p.item.id} style={{ gap: 4 }}>
          <Text style={cs.small}>
            ✓ {p.title} · {prettyDate(p.doneOn)}
          </Text>
          {p.memories.map((m, k) => (
            <Bubble key={k} who={m.author === s.me ? 'You' : s.partner} mine={m.author === s.me}>{m.text}</Bubble>
          ))}
        </View>
      ))}
      <Button compact kind="ghost" label={browse ? 'Hide ideas' : `See all ${DATE_IDEAS.length} ideas`} onPress={() => setBrowse(!browse)} />
      {browse
        ? DATE_IDEAS.map((d) => (
            <View key={d.id} style={cs.gRow}>
              <Text style={[cs.strong, { flex: 1 }]}>
                {d.emoji} {pick(d.t, lang)}
              </Text>
              <Text style={cs.small}>{COST[d.cost]}</Text>
              <Button compact kind="soft" label="Plan" onPress={() => planIdea(d)} />
            </View>
          ))
        : null}
    </Card>
  );
}

/* ---------------- Rewards ---------------- */
function Rewards({ s, onPlan }: { s: CoupleSpace; onPlan: (d: Draft) => void }) {
  const lang = useLang();
  const [msg, setMsg] = useState<string>();
  const points = ourPoints(s.items).total;
  const r = rewardState(points, s.items);
  const claim = async (n: number, rewardIdx: string, title: string) => {
    tap('success');
    const res = await s.send('milestone', { type: 'reward', n, rewardId: rewardIdx }, rewardId(n, s.me));
    setMsg(sentText(res, s.partner, 'Claim shared with'));
    if (res !== 'error') onPlan({ title, when: '', time: '', reward: n });
  };
  const chooser = (n: number) => (chooserFor(n, s.me, s.partnerId) === s.me ? 'You choose' : `${s.partner} chooses`);
  return (
    <Card style={{ gap: 10 }}>
      <Text style={cs.label}>WHAT OUR POINTS UNLOCK 🎁</Text>
      <T variant="caption">Every {UNLOCK_EVERY} points together unlocks the next treat, and you take turns choosing. A promise between you two: nothing is bought by the app.</T>
      <View style={cs.row}>
        <ProgressBar value={r.progress} color={blush.text} track={blush.line} />
        <Text style={cs.small}>
          {points} pts
        </Text>
      </View>
      {r.list
        .slice()
        .reverse()
        .map((u) => (
          <View key={u.n} style={cs.gRow}>
            <Text style={{ fontSize: 22 }}>{u.reward.emoji}</Text>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={cs.strong}>{pick(u.reward.t, lang)}</Text>
              <Text style={cs.small}>
                Unlocked at {u.n * UNLOCK_EVERY} · {chooser(u.n)}
              </Text>
            </View>
            {u.claimed ? <Pill label="Claimed ✓" tone="sage" /> : <Button compact label="Claim & plan" onPress={() => claim(u.n, u.reward.id, pick(u.reward.t, lang))} />}
          </View>
        ))}
      <View style={[cs.gRow, { opacity: 0.7 }]}>
        <Text style={{ fontSize: 22 }}>🔒</Text>
        <View style={{ flex: 1 }}>
          <Text style={cs.strong}>{pick(UNLOCKS[r.earned % UNLOCKS.length].t, lang)}</Text>
          <Text style={cs.small}>
            Unlocks at {(r.earned + 1) * UNLOCK_EVERY} · {chooser(r.earned + 1)}
          </Text>
        </View>
      </View>
      <Status text={msg} />
    </Card>
  );
}
