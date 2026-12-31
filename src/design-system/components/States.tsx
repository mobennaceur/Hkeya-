import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { useI18n } from '@/i18n';
import { messageOf } from '@/services/errors';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { Button } from './Button';
import { Text } from './Text';

interface EmptyStateProps {
  title: string;
  text: string;
  /** Image de l'état. */
  picture?: ReactNode;
  children?: ReactNode;
}

/** Un écran vide dit pourquoi il l'est et propose le geste qui le remplit. */
export function EmptyState({ title, text, picture, children }: EmptyStateProps) {
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      {picture}
      <View style={styles.words}>
        <Text variant="heading" align="center" accessibilityRole="header">
          {title}
        </Text>
        <Text color="textSoft" align="center">
          {text}
        </Text>
      </View>
      {children ? (
        <View style={styles.actions}>
          {/* Un bouton se cale au début de sa colonne : seul dans la sienne, il est au milieu de l'écran. */}
          {Children.toArray(children).map((action, at) => (
            <View key={at}>{action}</View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Échec de chargement : la cause en clair, et de quoi recommencer. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.empty} role="alert">
      <Icon name="offline" size={36} color={colors.textFaint} />
      <View style={styles.words}>
        <Text variant="heading" align="center" accessibilityRole="header">
          {t.errors.title}
        </Text>
        <Text color="textSoft" align="center">
          {messageOf(error, t)}
        </Text>
      </View>
      {onRetry ? (
        <Button title={t.actions.retry} kind="secondary" icon="redo" onPress={onRetry} style={styles.center} />
      ) : null}
    </View>
  );
}

/** Bandeau d'information, dans le fil de la page. */
export function Banner({ icon, children, action }: { icon?: IconName; children: string; action?: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.banner}>
      {icon ? <Icon name={icon} size={20} color={colors.accentText} /> : null}
      <Text variant="small" color="textSoft" style={styles.bannerText}>
        {children}
      </Text>
      {action}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  empty: { alignItems: 'center', gap: space.xl, paddingVertical: space.huge, paddingHorizontal: space.lg },
  words: { gap: space.sm, maxWidth: 340 },
  actions: { gap: space.sm, alignItems: 'center' },
  center: { alignSelf: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.md,
    borderRadius: radius.field,
    backgroundColor: c.surfaceSoft,
  },
  bannerText: { flex: 1 },
}));
