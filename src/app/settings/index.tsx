import { onlineManager, useMutation, useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Confirm, Header, Options, Row, Screen, Section, Sheet, SwitchRow, Text, TextField, toast } from '@/design-system/components'; // prettier-ignore
import { Wordmark } from '@/design-system/brand/Logo';
import { space, type TextScale } from '@/design-system/tokens';
import { useMe } from '@/features/auth/me';
import { useIsMember, useSession } from '@/features/auth/session';
import { InstallRow, OfflineRow } from '@/features/install/components/InstallCard';
import { StartSheet } from '@/features/places/components/StartPicker';
import { useOrigin } from '@/features/places/origin';
import { TasteGrid } from '@/features/preferences/components/TasteGrid';
import { type Appearance, usePreferences } from '@/features/preferences/store';
import { startOver } from '@/features/settings/startOver';
import { LOCALE_CODES, LOCALES, useI18n } from '@/i18n';
import { normalize } from '@/lib/search';
import { backend } from '@/services';
import { keys, queryClient } from '@/services/query';

export default function Settings() {
  const { t } = useI18n();
  return (
    <Screen header={<Header title={t.settings.title} />}>
      <View style={styles.sections}>
        <Outings />
        <Display />
        <Notices />
        <Account />
        <Data />
        <About />
      </View>
    </Screen>
  );
}

function Outings() {
  const { t, region, kind, join } = useI18n();
  const origin = useOrigin();
  const tastes = usePreferences((s) => s.tastes);
  const [open, setOpen] = useState<'from' | 'tastes' | null>(null);
  const close = () => setOpen(null);
  return (
    <Section title={t.settings.outings}>
      <Row
        title={t.settings.from}
        value={origin.here ? t.start.here : region(origin.region)}
        onPress={() => setOpen('from')}
      />
      <Row
        title={t.settings.tastes}
        value={tastes.length ? join(...tastes.map(kind)) : t.settings.tastesNone}
        onPress={() => setOpen('tastes')}
      />
      <StartSheet visible={open === 'from'} onClose={close} />
      <Sheet visible={open === 'tastes'} title={t.settings.tastes} onClose={close}>
        <TasteGrid />
        <Button wide title={t.actions.done} onPress={close} />
      </Sheet>
    </Section>
  );
}

function Display() {
  const { t, locale } = useI18n();
  const { appearance, textScale, set } = usePreferences();
  const [open, setOpen] = useState<'language' | 'appearance' | 'text' | null>(null);
  const looks: Record<Appearance, string> = {
    light: t.settings.light,
    night: t.settings.night,
    system: t.settings.system,
  };
  const sizes: Record<TextScale, string> = {
    normal: t.settings.textNormal,
    large: t.settings.textLarge,
    larger: t.settings.textLarger,
  };
  const close = () => setOpen(null);
  return (
    <Section title={t.settings.appearance}>
      <Row title={t.settings.language} value={LOCALES[locale].label} onPress={() => setOpen('language')} />
      <Row title={t.settings.appearance} value={looks[appearance]} onPress={() => setOpen('appearance')} />
      <Row title={t.settings.textSize} value={sizes[textScale]} onPress={() => setOpen('text')} />
      <Sheet visible={open === 'language'} title={t.settings.language} onClose={close}>
        <Options
          label={t.settings.language}
          selected={locale}
          onSelect={(code) => (set({ locale: code }), close())}
          options={LOCALE_CODES.map((code) => ({ value: code, title: LOCALES[code].label }))}
        />
      </Sheet>
      <Sheet visible={open === 'appearance'} title={t.settings.appearance} onClose={close}>
        <Options
          label={t.settings.appearance}
          selected={appearance}
          onSelect={(value) => (set({ appearance: value }), close())}
          options={(Object.keys(looks) as Appearance[]).map((value) => ({ value, title: looks[value] }))}
        />
      </Sheet>
      <Sheet visible={open === 'text'} title={t.settings.textSize} onClose={close}>
        <Options
          label={t.settings.textSize}
          selected={textScale}
          onSelect={(value) => set({ textScale: value })}
          options={(Object.keys(sizes) as TextScale[]).map((value) => ({ value, title: sizes[value] }))}
        />
      </Sheet>
    </Section>
  );
}

function Notices() {
  const { t } = useI18n();
  const { remindBefore, remindAfter, set } = usePreferences();
  return (
    <Section title={t.settings.notices}>
      <SwitchRow title={t.settings.remindBefore} value={remindBefore} onChange={(on) => set({ remindBefore: on })} />
      <SwitchRow title={t.settings.remindAfter} value={remindAfter} onChange={(on) => set({ remindAfter: on })} />
      <Text variant="small" color="textSoft" style={styles.hint}>
        {t.settings.noticesHint}
      </Text>
    </Section>
  );
}

function Account() {
  const { t } = useI18n();
  const member = useIsMember();
  const known = usePreferences((s) => s.hadAccount);
  const email = useSession((s) => s.session?.email);
  const { data: me } = useMe();
  const [deleting, setDeleting] = useState(false);
  const signOut = useMutation({
    mutationFn: backend.auth.signOut,
    onSuccess: () => toast(t.auth.signedOut, 'check'),
  });
  if (!member)
    return (
      <Section title={t.settings.account}>
        <Row
          title={known ? t.auth.signIn : t.auth.signUp}
          hint={backend.demo ? t.notebook.keepDemo : t.notebook.keepText}
          onPress={() => router.navigate(known ? '/auth/sign-in' : '/auth/sign-up')}
        />
      </Section>
    );
  return (
    <Section title={t.settings.account}>
      <Row title={t.auth.email} value={email} />
      <Row title={t.settings.profile} value={me?.name} onPress={() => router.navigate('/settings/profile')} />
      <Row title={t.settings.signOut} trailing={null} onPress={() => signOut.mutate()} />
      <Row title={t.settings.deleteAccount} color="danger" trailing={null} onPress={() => setDeleting(true)} />
      <DeleteAccount visible={deleting} onClose={() => setDeleting(false)} />
    </Section>
  );
}

/** Suppression définitive : un mot à écrire, pour qu'un appui par erreur ne suffise jamais. */
function DeleteAccount({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const word = t.settings.deleteWord;
  const close = () => {
    setTyped('');
    onClose();
  };
  const remove = useMutation({
    mutationFn: backend.auth.deleteAccount,
    onSuccess: () => {
      close();
      toast(t.settings.deleted, 'check');
      router.replace('/');
    },
  });
  return (
    <Sheet visible={visible} title={t.settings.deleteTitle} onClose={close}>
      <Text color="textSoft">{t.settings.deleteText}</Text>
      <TextField
        label={t.settings.deleteType(word)}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Button
        wide
        kind="danger"
        title={t.settings.deleteConfirm}
        // Majuscules, accents et signes de prononciation ne comptent pas : seul le mot compte.
        disabled={normalize(typed) !== normalize(word)}
        loading={remove.isPending}
        onPress={() => remove.mutate()}
      />
      <Button wide kind="quiet" title={t.actions.cancel} onPress={close} />
    </Sheet>
  );
}

function Data() {
  const { t } = useI18n();
  const demo = backend.demo;
  const [offline, setOffline] = useState(demo?.offline() ?? false);
  const [confirming, setConfirming] = useState(false);
  return (
    <Section title={t.settings.data}>
      {demo ? <Row title={t.settings.sourceDemo} hint={t.settings.sourceDemoText} /> : <Server />}
      <OfflineRow />
      {demo ? (
        <SwitchRow
          title={t.settings.simulateOffline}
          hint={t.settings.simulateOfflineText}
          value={offline}
          onChange={(on) => {
            demo.setOffline(on);
            // Toute l'application réagit comme à une vraie coupure, y compris au retour du réseau.
            onlineManager.setOnline(!on);
            setOffline(on);
            void queryClient.invalidateQueries();
          }}
        />
      ) : null}
      <Row title={t.settings.startOver} color="danger" trailing={null} onPress={() => setConfirming(true)} />
      <Confirm
        visible={confirming}
        title={t.settings.startOverTitle}
        text={t.settings.startOverText}
        action={t.settings.startOver}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void startOver().then(() => {
            toast(t.settings.startOverDone, 'check');
            router.dismissTo('/onboarding');
          });
        }}
      />
    </Section>
  );
}

/** « Joignable » ne s'écrit qu'après une vraie réponse du serveur. */
function Server() {
  const { t } = useI18n();
  const server = useQuery({
    queryKey: keys.server,
    queryFn: () => backend.ping().then(() => true),
    refetchOnMount: 'always',
    retry: false,
  });
  if (server.isFetching) return <Row title={t.settings.serverChecking} />;
  return server.isError ? (
    <Row title={t.settings.serverOffline} hint={t.settings.serverOfflineText} />
  ) : (
    <Row title={t.settings.serverOnline} hint={t.settings.serverOnlineText} />
  );
}

function About() {
  const { t } = useI18n();
  return (
    <Section title={t.settings.about}>
      <View style={styles.about}>
        <Wordmark height={26} />
        <Text>{t.settings.aboutText}</Text>
        <Text variant="small" color="textSoft">
          {t.settings.version(Constants.expoConfig?.version ?? '')}
        </Text>
      </View>
      <InstallRow />
      <Row title={t.settings.credits} hint={t.settings.creditsText} />
    </Section>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxxl, paddingTop: space.sm },
  about: { gap: space.sm, paddingVertical: space.md },
  hint: { paddingTop: space.md },
});
