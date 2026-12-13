// On Today: each focus goal's ONE next action, so goals show up in the day instead of living in a separate screen.
import { router } from 'expo-router';

import { Button, Card, T, tap } from '@/components/ui';
import { configOf } from '@/lib/discipline';
import { type StudioGoal, completeAction, withAuto } from '@/lib/goal-studio';
import { goalsOf } from '@/lib/goals';
import { say } from '@/lib/nudges';
import { useStore } from '@/lib/store';
import { useMeasures } from '@/lib/use-measures';
import { colors } from '@/theme/tokens';

export function GoalToday() {
  const { state, dispatch } = useStore();
  const lang = configOf(state.collections).nudgeLang;
  const L = (l: { en: string; hi: string }) => say(l, lang);
  const m = useMeasures();
  const active = withAuto(goalsOf(state.collections) as StudioGoal[], m).filter((g) => g.status === 'active');
  const focus = active.filter((g) => g.focus).slice(0, 3);
  const withAction = focus.filter((g) => g.nextAction).slice(0, 2);

  if (active.length === 0)
    return (
      <Card tone="honey" style={{ gap: 8 }}>
        <T variant="label" style={{ color: colors.accentText }}>GOALS</T>
        <T variant="h2">{L({ en: 'No goal yet. Pick one for this month.', hi: 'अभी कोई लक्ष्य नहीं। इस महीने का एक चुनो।' })}</T>
        <Button kind="gold" label={L({ en: 'Set my first goal (2 minutes)', hi: 'मेरा पहला लक्ष्य (2 मिनट)' })} onPress={() => router.push('/goals' as never)} />
      </Card>
    );
  if (!withAction.length)
    return (
      <Card style={{ gap: 6 }}>
        <T variant="label">GOALS</T>
        <T variant="body">{L({ en: 'Your goals have no next action. Choose one step for this week.', hi: 'आपके लक्ष्यों का कोई अगला कदम नहीं। इस हफ़्ते का एक कदम चुनो।' })}</T>
        <Button compact kind="soft" label={L({ en: 'Open Goals', hi: 'लक्ष्य खोलो' })} onPress={() => router.push('/goals' as never)} />
      </Card>
    );
  return (
    <Card style={{ gap: 8 }}>
      <T variant="label">{L({ en: 'TODAY FOR MY GOALS', hi: 'आज मेरे लक्ष्यों के लिए' })}</T>
      {withAction.map((g) => (
        <T key={g.id} variant="body">🎯 {g.title}: {g.nextAction}</T>
      ))}
      {withAction.map((g) => (
        <Button key={`${g.id}-d`} compact kind="soft" label={`✓ ${g.nextAction!.slice(0, 32)}`} onPress={() => { tap('success'); dispatch({ type: 'col/put', table: 'goals', row: completeAction(g) as { id: string } }); }} />
      ))}
    </Card>
  );
}
