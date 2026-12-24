import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { Text } from './Text';
import { Touchable } from './Touchable';

interface ChipProps {
  title: string;
  selected?: boolean;
  icon?: IconName;
  onPress: () => void;
  role?: 'button' | 'checkbox' | 'radio';
}

export function Chip({ title, selected = false, icon, onPress, role = 'button' }: ChipProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Touchable
      label={title}
      accessibilityRole={role}
      {...(role === 'button' ? { accessibilityState: { selected } } : { 'aria-checked': selected })}
      feedback="select"
      onPress={onPress}
      style={[styles.base, selected && styles.selected]}
    >
      <Text variant="smallStrong" color={selected ? 'onPrimary' : 'text'} numberOfLines={1}>
        {title}
      </Text>
      {icon ? <Icon name={icon} size={16} color={selected ? colors.onPrimary : colors.textSoft} /> : null}
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: 44,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: c.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
  },
  selected: { backgroundColor: c.primary, borderColor: c.primary },
}));
