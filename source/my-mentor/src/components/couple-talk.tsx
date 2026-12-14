// Couple Space "Talk & repair": today's small act, a thought for the day, conversation guides, the love-language
// conversation starter and the repair scripts (with the safety line). Content is unchanged from earlier versions.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';

import { cs, useLang } from '@/components/couple-ui';
import { Button, Card, Chip, SectionTitle, T } from '@/components/ui';
import { GUIDES, LOVE_LANGUAGES, LOVE_QUIZ, type LoveKey, loveResult, noteFor, pick, quoteFor, REPAIR } from '@/lib/couple-content';
import { dateKey } from '@/lib/metrics';
import { colors, space } from '@/theme/tokens';

const THEMES = ['love', 'respect', 'appreciation', 'repair'] as const;

export function SmallAct() {
  const lang = useLang();
  const note = noteFor(dateKey());
  return (
    <Card tone="honey" style={{ gap: 6 }}>
      <T variant="label" style={{ color: colors.accentText }}>TODAY'S SMALL ACT · {note.theme.toUpperCase()}</T>
      <T variant="title">{pick(note.note, lang)}</T>
      <Button compact kind="soft" label="Share with partner" onPress={() => Share.share({ message: pick(note.note, lang) })} />
    </Card>
  );
}

export function TalkTab() {
  const lang = useLang();
  const today = dateKey();
  const [theme, setTheme] = useState<(typeof THEMES)[number]>('love');
  const q = quoteFor(today, theme);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [answers, setAnswers] = useState<LoveKey[]>([]);
  const result = answers.length === LOVE_QUIZ.length ? loveResult(answers) : null;
  return (
    <View style={{ gap: space(1.25) }}>
      <SmallAct />
      <Card style={{ gap: 10 }}>
        <View style={cs.wrap}>
          {THEMES.map((t) => (
            <Chip key={t} label={t[0].toUpperCase() + t.slice(1)} selected={theme === t} onPress={() => setTheme(t)} />
          ))}
        </View>
        <Text style={cs.serif}>“{pick(q.q, lang)}”</Text>
        <View style={cs.row}>
          <Button compact kind="ghost" label={copied ? 'Copied ✓' : 'Copy'} onPress={async () => { await Clipboard.setStringAsync(pick(q.q, lang)); setCopied(true); setTimeout(() => setCopied(false), 1500); }} />
          <Button compact kind="ghost" label="Send to partner" onPress={() => Share.share({ message: pick(q.q, lang) })} />
        </View>
      </Card>

      <SectionTitle title="Conversation guides" />
      <T variant="caption">Short guides for conversations that matter. Prompts, not a script. Sit side by side, phones away.</T>
      {GUIDES.map((g) => (
        <Pressable key={g.id} onPress={() => setOpen(open === g.id ? null : g.id)} accessibilityRole="button" accessibilityState={{ expanded: open === g.id }}>
          <Card style={{ gap: 8 }}>
            <Text style={cs.title}>{pick(g.title, lang)}</Text>
            {open === g.id ? (
              <>
                <T variant="body" style={{ color: colors.muted }}>{g.purpose}</T>
                {g.questions.map((x, i) => (
                  <T key={i} variant="body">{i + 1}. {x}</T>
                ))}
                <Card tone="honey" style={{ padding: space(1.5) }}>
                  <T variant="caption" style={{ color: colors.accentText }}>Tip: {g.tip}</T>
                </Card>
              </>
            ) : null}
          </Card>
        </Pressable>
      ))}

      <Card style={{ gap: 10 }}>
        <SectionTitle title="Love languages (a conversation starter)" />
        {!quiz ? (
          <Button compact kind="soft" label="Take the 5-question quiz" onPress={() => setQuiz(true)} />
        ) : result ? (
          <>
            {result.map((r) => (
              <View key={r.key} style={[cs.row, { justifyContent: 'space-between' }]}>
                <Text style={cs.strong}>{r.label}</Text>
                <Text style={cs.small}>
                  {r.score}/{LOVE_QUIZ.length}
                </Text>
              </View>
            ))}
            <T variant="body">Your strongest: {result[0].label}. {result[0].tip} Share this with your partner and ask for theirs. It is a starting point, not a diagnosis.</T>
            <Button compact kind="ghost" label="Retake" onPress={() => setAnswers([])} />
          </>
        ) : (
          <>
            <T variant="label">Question {answers.length + 1} of {LOVE_QUIZ.length}</T>
            <T variant="title">{LOVE_QUIZ[answers.length].q}</T>
            {LOVE_QUIZ[answers.length].options.map((o) => (
              <Button key={o.text} kind="soft" label={o.text} onPress={() => setAnswers([...answers, o.key])} />
            ))}
          </>
        )}
        <Text style={cs.small}>{LOVE_LANGUAGES.length} styles: words, time, acts, touch, gifts.</Text>
      </Card>

      <SectionTitle title="Repair scripts" />
      <Card tone="sand" style={{ gap: 6 }}>
        <T variant="label">BEFORE YOU SPEAK</T>
        <T variant="body">Breathe out slowly for six counts. Ask yourself: do I want to be right, or do I want to be close? Speak to the person, not the problem.</T>
      </Card>
      {REPAIR.map((s) => (
        <Card key={s.id} style={{ gap: 8 }}>
          <T variant="label">{pick(s.when, lang).toUpperCase()}</T>
          <T variant="title">{pick(s.say, lang)}</T>
          <View style={cs.row}>
            <Button compact kind="ghost" label="Copy" onPress={() => Clipboard.setStringAsync(pick(s.say, lang))} />
            <Button compact kind="ghost" label="Share" onPress={() => Share.share({ message: pick(s.say, lang) })} />
          </View>
        </Card>
      ))}
      <Card tone="honey" style={{ gap: 6 }}>
        <T variant="label" style={{ color: colors.accentText }}>IF THINGS FEEL UNSAFE</T>
        <T variant="body">If you or your partner feel unsafe or hopeless, please contact someone you trust or a professional. India: 112 for emergencies, Tele-MANAS 14416 for mental health support.</T>
      </Card>
    </View>
  );
}
