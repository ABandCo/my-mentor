// Couple Space link status (top banner) and the link sheet: two consents to link (one creates a code, the other
// enters it), preview mode before linking, offline notice, and the "show on Home" preference.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, Text, TextInput, View } from 'react-native';

import { blush, cs, Status } from '@/components/couple-ui';
import { IconButton, Sheet } from '@/components/kit';
import { Button, Card, T } from '@/components/ui';
import type { CoupleSpace } from '@/lib/couple';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/theme/tokens';

export function LinkBanner({ s }: { s: CoupleSpace }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string>();
  const c = s.c;
  const pending = c.couple?.status === 'pending';
  return (
    <>
      <Card style={[cs.card, { gap: 8 }]}>
        <View style={cs.row}>
          <Text style={{ fontSize: 26 }}>{s.linked ? '💞' : '🤍'}</Text>
          <View style={{ flex: 1 }}>
            <T variant="title">{s.linked ? `You and ${s.partner}` : pending ? 'Invite waiting' : 'Preview on this phone'}</T>
            <T variant="caption">
              {s.linked
                ? c.offline
                  ? 'Offline: showing what was last loaded. New things wait on this phone.'
                  : 'Only what you each post here is visible to the other.'
                : pending
                  ? `Code ${c.couple!.inviteCode}: your partner enters it to link.`
                  : 'Try everything now. Link with your partner so you both see it.'}
            </T>
          </View>
          {s.linked ? <IconButton icon="refresh" label="Refresh" onPress={c.refresh} /> : null}
          <IconButton icon="settings-outline" label="Link and privacy" onPress={() => setOpen(true)} />
        </View>
        {!s.linked ? <Button compact label={!s.signedIn ? 'Sign in to link' : pending ? 'Show code' : 'Link with your partner'} onPress={() => (!s.signedIn ? router.push('/sign-in') : setOpen(true))} /> : null}
        {s.queuedCount ? <Text style={cs.small}>{s.queuedCount} waiting to send…</Text> : null}
        {s.linked && s.savedBeforeLink.length ? (
          <View style={{ gap: 6, backgroundColor: blush.bg, borderRadius: 14, padding: 10 }}>
            <T variant="caption">You wrote {s.savedBeforeLink.length} thing{s.savedBeforeLink.length === 1 ? '' : 's'} before linking. They are only on this phone.</T>
            <Button
              compact
              kind="soft"
              label={`Share them with ${s.partner}`}
              onPress={async () => {
                const n = await s.shareSaved();
                setMsg(n ? `Shared ${n} with ${s.partner} ❤️` : 'Could not share right now. Try again when online.');
              }}
            />
          </View>
        ) : null}
        <Status text={msg} />
        {c.error && !c.offline ? <Text style={[cs.small, { color: colors.firmText }]}>{c.error}</Text> : null}
      </Card>
      <LinkSheet s={s} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function LinkSheet({ s, visible, onClose }: { s: CoupleSpace; visible: boolean; onClose: () => void }) {
  const c = s.c;
  const [code, setCode] = useState('');
  const pending = c.couple?.status === 'pending';
  return (
    <Sheet visible={visible} onClose={onClose} title="Link and privacy">
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        {!supabase ? (
          <T variant="body">Sharing is not set up in this build. Everything stays on this phone.</T>
        ) : !s.signedIn ? (
          <>
            <T variant="body">Sharing needs an account for each of you, so only the two of you can see what you share.</T>
            <Button label="Sign in" onPress={() => { onClose(); router.push('/sign-in'); }} />
          </>
        ) : s.linked ? (
          <T variant="body">You are linked with {s.partner}. End the link or unshare items under Our story → Sharing controls.</T>
        ) : pending ? (
          <View style={{ gap: 10, alignItems: 'center' }}>
            <T variant="label">YOUR INVITE CODE</T>
            <Text style={{ fontFamily: fonts.displayBold, fontSize: 38, letterSpacing: 6, color: colors.primaryText }} selectable accessibilityLabel={`Invite code ${c.couple!.inviteCode.split('').join(' ')}`}>
              {c.couple!.inviteCode}
            </Text>
            <T variant="caption">Give this to your partner in person or by message. They enter it here. It works once.</T>
            <Button compact kind="soft" label="Share code" onPress={() => Share.share({ message: `My Mentor Couple Space code: ${c.couple!.inviteCode}` })} />
            <Button compact kind="ghost" label="Check if linked" onPress={c.refresh} />
            <Button compact kind="firm" label="Cancel invite" onPress={c.end} />
          </View>
        ) : (
          <>
            <T variant="body">Both of you must agree. One creates a code, the other enters it. Either of you can end the link at any time, and everything shared disappears for both.</T>
            <Button label="Create an invite code" onPress={c.createInvite} />
            <T variant="title">Have a code?</T>
            <TextInput value={code} onChangeText={(t) => setCode(t.toUpperCase())} autoCapitalize="characters" placeholder="8-character code" placeholderTextColor={colors.muted} style={cs.input} maxLength={8} accessibilityLabel="Invite code" />
            <Button kind="soft" label="Join" disabled={code.trim().length < 8} onPress={() => c.accept(code)} />
          </>
        )}
        {c.error ? <Text style={[cs.small, { color: colors.firmText }]}>{c.error}</Text> : null}
        <View style={{ height: 1, backgroundColor: colors.hairline }} />
        <T variant="title">Couple card on Home</T>
        <T variant="caption">A small card on Home with today's question and new love notes. It hides itself when there is nothing new.</T>
        <Button compact kind={s.prefs.homeCard ? 'ghost' : 'soft'} label={s.prefs.homeCard ? 'Hide it from Home' : 'Show it on Home'} onPress={() => s.setPrefs({ homeCard: !s.prefs.homeCard })} />
        <T variant="caption">Couple Space sends no notifications of its own. No rankings or comparisons between the two of you.</T>
      </ScrollView>
    </Sheet>
  );
}
