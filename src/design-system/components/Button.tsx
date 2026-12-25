import { View } from 'react-native';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space, TOUCH } from '../tokens';

import { Spinner } from './Spinner';
import { Text, type TextColor } from './Text';
import { Touchable, type TouchableProps } from './Touchable';

export type ButtonKind = 'primary' | 'secondary' | 'warm' | 'quiet' | 'danger';

interface ButtonProps extends Omit<TouchableProps, 'children' | 'label'> {
  /** Un verbe qui dit ce qui va se passer. */
  title: string;
  kind?: ButtonKind;
  icon?: IconName;
  loading?: boolean;
  compact?: boolean;
  /** Occupe toute la largeur disponible. */
  wide?: boolean;
  /** Bouton discret posé au bord de la colonne : son texte s'aligne sur ce bord, et sa zone d'appui déborde dans la marge. */
  flush?: 'start' | 'end';
}

const INK = {
  primary: 'onPrimary',
  secondary: 'text',
  warm: 'onWarm',
  quiet: 'accentText',
  danger: 'danger',
} as const satisfies Record<ButtonKind, TextColor>;

export function Button({
  title,
  kind = 'primary',
  icon,
  loading,
  compact,
  wide,
  flush,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  const ink = INK[kind];
  const edge = flush && { [flush === 'start' ? 'marginStart' : 'marginEnd']: -(compact ? space.lg : space.sm) };
  return (
    <Touchable
      label={title}
      aria-busy={!!loading}
      disabled={disabled || loading}
      style={[styles.base, styles[kind], compact && styles.compact, wide && styles.wide, edge, style]}
      {...rest}
    >
      {loading ? <Spinner color={colors[ink]} /> : icon ? <Icon name={icon} size={20} color={colors[ink]} /> : null}
      <View style={styles.label}>
        <Text variant={compact ? 'smallStrong' : 'button'} color={ink} align="center" numberOfLines={2}>
          {title}
        </Text>
      </View>
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: TOUCH + 4,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
  },
  compact: { minHeight: 44, paddingHorizontal: space.lg },
  wide: { alignSelf: 'stretch' },
  label: { flexShrink: 1 },
  primary: { backgroundColor: c.primary },
  secondary: { backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.control },
  warm: { backgroundColor: c.warmStrong },
  quiet: { backgroundColor: 'transparent', paddingHorizontal: space.sm },
  danger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.danger },
}));
