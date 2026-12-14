// Couple Space: a warm, private space for the two of you. Most-used things first:
//  Today  - our points, today's question (both answer, then reveal), love notes, appreciation jar, rituals, daily summary
//  Dates  - Sunday review together, the date jar (pick, plan, done + memory), what our points unlock
//  Story  - special dates, our story, shared dreams, monthly reflection, sharing controls
//  Talk   - small act, a thought, conversation guides, love-language starter, repair scripts
// Works before linking (kept on this phone, with a clear "link with your partner" prompt) and offline (waits, then sends).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DatesTab } from '@/components/couple-dates';
import { LinkBanner } from '@/components/couple-link';
import { StoryTab } from '@/components/couple-story';
import { CoupleSummary } from '@/components/couple-summary';
import { TalkTab } from '@/components/couple-talk';
import { AppreciationJar, DailyQuestion, LoveNotes, PointsBar, RitualsToday } from '@/components/couple-today';
import { IconButton, ScreenHeader, Segmented } from '@/components/kit';
import { T } from '@/components/ui';
import { useCoupleSpace } from '@/lib/couple';
import { colors, space } from '@/theme/tokens';

type Tab = 'today' | 'dates' | 'story' | 'talk';
const TABS: Tab[] = ['today', 'dates', 'story', 'talk'];

export default function Couple() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.includes(params.tab as Tab) ? (params.tab as Tab) : 'today');
  const s = useCoupleSpace();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Couple Space" hi="हम दोनों" left={<IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />} />
        <LinkBanner s={s} />
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'today', label: 'Today' },
            { key: 'dates', label: 'Dates' },
            { key: 'story', label: 'Story' },
            { key: 'talk', label: 'Talk' },
          ]}
        />
        {tab === 'today' && (
          <View style={{ gap: space(1.5) }}>
            <PointsBar s={s} onRewards={() => setTab('dates')} />
            <DailyQuestion s={s} />
            <LoveNotes s={s} />
            <AppreciationJar s={s} />
            <RitualsToday s={s} />
            {s.linked ? <CoupleSummary c={s.c} /> : null}
          </View>
        )}
        {tab === 'dates' && <DatesTab s={s} />}
        {tab === 'story' && <StoryTab s={s} />}
        {tab === 'talk' && <TalkTab />}
        <T variant="caption">No rankings or comparisons between the two of you. Only what you each choose to share is ever visible to the other.</T>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space(2.5), paddingBottom: space(6), gap: space(1.75), maxWidth: 640, width: '100%', alignSelf: 'center' },
});
