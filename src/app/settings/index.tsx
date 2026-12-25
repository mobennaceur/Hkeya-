import { onlineManager, useMutation, useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Confirm, Header, Options, Row, Screen, Section, Sheet, SwitchRow, Text, TextField, toast } from '@/design-system/components'; // prettier-ignore
import { Wordmark } from '@/design-system/brand/Logo';
import { space, type TextScale } from '@/design-system/tokens';
import { useIsMember, useSession } from '@/features/auth/session';
import { useInboxSettings, useSaveInboxSettings } from '@/features/inbox/queries';
import { InstallRow, OfflineRow } from '@/features/install/components/InstallCard';
import { type Appearance, usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import { resetDemo } from '@/features/settings/resetDemo';
import { LOCALE_CODES, LOCALES, useI18n } from '@/i18n';
import { LANGS } from '@/lib/domain';
import { normalize } from '@/lib/search';
import { backend } from '@/services';
import { keys, queryClient } from '@/services/query';

export default function Settings() {
  const { t } = useI18n();
  const member = useIsMember();
  return (
    <Screen header={<Header title={t.settings.title} />}>
      <View style={styles.sections}>
        <Display />
        <Listening />
        {member ? <Notifications /> : null}
        {member ? <Account /> : null}
        <Data />
        <About />
      </View>
    </Screen>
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
    <Section>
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

function Listening() {
  const { t } = useI18n();
  const { listenLangs, toggleListenLang, autoNext, set } = usePreferences();
  return (
    <Section title={t.settings.listening}>
      <Text variant="label">{t.settings.listenLangs}</Text>
      <Text variant="small" color="textSoft">
        {t.settings.listenLangsHint}
      </Text>
      <Options
        multiple
        label={t.settings.listenLangs}
        selected={listenLangs}
        onSelect={toggleListenLang}
        options={LANGS.map((value) => ({ value, title: t.langs[value] }))}
      />
      <SwitchRow title={t.player.autoNext} value={autoNext} onChange={(on) => set({ autoNext: on })} />
      <OfflineRow />
    </Section>
  );
}

function Notifications() {
  const { t } = useI18n();
  const settings = useInboxSettings();
  const save = useSaveInboxSettings();
  if (!settings.data) return null;
  const { data } = settings;
  const change = (patch: Partial<typeof data>) => save.mutate({ ...data, ...patch });
  return (
    <Section title={t.settings.notifications}>
      <SwitchRow
        title={t.settings.notifStories}
        value={data.newStories}
        onChange={(newStories) => change({ newStories })}
      />
      <SwitchRow title={t.settings.notifThanks} value={data.thanks} onChange={(thanks) => change({ thanks })} />
      <SwitchRow title={t.settings.notifFollows} value={data.follows} onChange={(follows) => change({ follows })} />
    </Section>
  );
}

function Account() {
  const { t } = useI18n();
  const email = useSession((s) => s.session?.email);
  const [deleting, setDeleting] = useState(false);
  const signOut = useMutation({
    mutationFn: backend.auth.signOut,
    onSuccess: () => toast(t.auth.signedOut, 'check'),
  });
  return (
    <Section title={t.settings.account}>
      <Row title={t.auth.email} value={email} />
      <Row title={t.profile.edit} onPress={() => router.navigate('/settings/profile')} />
      <Row title={t.settings.blocked} onPress={() => router.navigate('/settings/blocked')} />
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
    mutationFn: async () => {
      const userId = useSession.getState().session?.userId;
      await backend.auth.deleteAccount();
      if (userId) await useDrafts.getState().forget(userId);
    },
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
      {demo ? (
        <>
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
          <Row title={t.settings.resetDemo} color="danger" trailing={null} onPress={() => setConfirming(true)} />
          <Confirm
            visible={confirming}
            title={t.settings.resetDemoTitle}
            text={t.settings.resetDemoText}
            action={t.settings.resetDemo}
            onClose={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              void resetDemo().then(() => {
                toast(t.settings.resetDone, 'check');
                router.replace('/onboarding');
              });
            }}
          />
        </>
      ) : null}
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
      <Row title={t.settings.designSystem} onPress={() => router.navigate('/settings/catalogue')} />
    </Section>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxxl, paddingTop: space.sm },
  about: { gap: space.sm, paddingVertical: space.md },
});
