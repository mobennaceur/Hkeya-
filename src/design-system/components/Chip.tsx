import { Platform } from 'react-native';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { Text } from './Text';
import { Touchable } from './Touchable';

interface ChipProps {
  title: string;
  /** Absent pour une simple action : rien n'est alors annoncé comme enfoncé ou non. */
  selected?: boolean;
  icon?: IconName;
  onPress: () => void;
  role?: 'button' | 'checkbox' | 'radio' | 'tab';
}

/** Ce que la pastille annonce, selon son rôle. Un bouton « enfoncé » s'écrit autrement dans un navigateur que sur un téléphone. */
const stateOf = (role: NonNullable<ChipProps['role']>, selected: boolean | undefined) => {
  if (role === 'checkbox' || role === 'radio') return { 'aria-checked': !!selected };
  if (role === 'tab') return { 'aria-selected': !!selected };
  if (selected === undefined) return null;
  return Platform.OS === 'web' ? { 'aria-pressed': selected } : { 'aria-selected': selected };
};

export function Chip({ title, selected, icon, onPress, role = 'button' }: ChipProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Touchable
      label={title}
      accessibilityRole={role}
      {...stateOf(role, selected)}
      feedback="select"
      onPress={onPress}
      style={[styles.base, !!icon && styles.withIcon, selected && styles.selected]}
    >
      {icon ? <Icon name={icon} size={19} color={selected ? colors.onPrimary : colors.title} /> : null}
      <Text variant="smallStrong" color={selected ? 'onPrimary' : 'title'} numberOfLines={1}>
        {title}
      </Text>
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm - 1,
  },
  // Une icône a déjà du blanc autour d'elle : le bord se rapproche.
  withIcon: { paddingStart: space.md },
  selected: { backgroundColor: c.primary },
}));
