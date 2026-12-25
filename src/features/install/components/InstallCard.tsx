import { type ReactNode, useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { Button, IconButton, Row, Sheet, Text, toast, Touchable } from '@/design-system/components';
import { Mark } from '@/design-system/brand/Logo';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { usePreferences } from '@/features/preferences/store';
import { useI18n } from '@/i18n';

import { type Install, useInstall, useOffline } from '../install';

/** Sur l'accueil de la version web, tant qu'elle s'ouvre dans un navigateur. */
export function InstallCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { t, join } = useI18n();
  const install = useInstall();
  const later = usePreferences((s) => s.installLater);
  const set = usePreferences((s) => s.set);
  if (!install || later) return null;
  const action = install.kind === 'steps' ? t.install.how : t.install.action;
  return (
    <InstallSheet install={install}>
      {(start) => (
        <View style={style}>
          <View style={styles.card}>
            <Touchable label={join(t.install.card, action)} onPress={start} style={styles.main}>
              <Mark size={40} />
              <View style={styles.words}>
                <Text variant="label">{t.install.card}</Text>
                <Text variant="small" color="accentText">
                  {action}
                </Text>
              </View>
            </Touchable>
            <IconButton
              icon="close"
              size={18}
              color="textFaint"
              label={t.install.later}
              onPress={() => set({ installLater: true })}
            />
          </View>
        </View>
      )}
    </InstallSheet>
  );
}

/** Dès la première page : mieux vaut installer avant de commencer, la version installée a sa propre mémoire. */
export function InstallButton() {
  const { t } = useI18n();
  const install = useInstall();
  if (!install) return null;
  return (
    <InstallSheet install={install}>
      {(start) => <Button wide kind="quiet" icon="addHome" title={t.install.title} onPress={start} />}
    </InstallSheet>
  );
}

/** Même chose depuis les paramètres, une fois la carte écartée. */
export function InstallRow() {
  const { t } = useI18n();
  const install = useInstall();
  if (!install) return null;
  return (
    <InstallSheet install={install}>
      {(start) => <Row title={t.install.title} hint={t.install.cardHint} onPress={start} />}
    </InstallSheet>
  );
}

/** Dit si l'on peut partir sans réseau. Rien dans l'application du téléphone, où les voix sont livrées avec elle. */
export function OfflineRow() {
  const { t } = useI18n();
  const offline = useOffline();
  if (!offline) return null;
  const { kept, all, proven } = offline;
  if (kept < all) return <Row title={t.install.offline} value={t.install.offlineKept(kept, all)} />;
  if (!proven) return <Row title={t.install.offline} hint={t.install.offlineReopen} />;
  return <Row title={t.install.offline} value={t.install.offlineReady} />;
}

interface InstallSheetProps {
  install: Install;
  children: (start: () => void) => ReactNode;
}

function InstallSheet({ install, children }: InstallSheetProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const start = () => {
    if (install.kind === 'steps') return setOpen(true);
    void install.ask().then((accepted) => accepted && toast(t.install.done, 'check'));
  };
  const steps: [IconName, string][] =
    install.kind === 'steps'
      ? [
          install.behindDots
            ? ['more', t.install.stepDots(install.share)]
            : ['share', t.install.stepShare(install.share)],
          ['addHome', t.install.stepAdd(install.home, install.add)],
        ]
      : [];
  return (
    <>
      {children(start)}
      <Sheet visible={open} title={t.install.title} onClose={() => setOpen(false)}>
        {steps.map(([icon, text]) => (
          <View key={icon} style={styles.step}>
            <View style={styles.glyph}>
              <Icon name={icon} color={colors.accentText} />
            </View>
            <Text style={styles.words}>{text}</Text>
          </View>
        ))}
        <View style={styles.step}>
          <View style={styles.glyph}>
            <Mark size={30} />
          </View>
          <Text style={styles.words}>{t.install.stepOpen}</Text>
        </View>
        <Text variant="small" color="textSoft">
          {t.install.before}
        </Text>
      </Sheet>
    </>
  );
}

const useStyles = makeStyles((c) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingEnd: space.xs,
    borderRadius: radius.card,
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.line,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  words: { flex: 1 },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  glyph: {
    width: 48,
    height: 48,
    borderRadius: radius.field,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceSoft,
  },
}));
