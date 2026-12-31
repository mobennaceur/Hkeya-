import { View } from 'react-native';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { type Colors, radius, TOUCH } from '../tokens';

import { Touchable, type TouchableProps } from './Touchable';

interface IconButtonProps extends Omit<TouchableProps, 'children' | 'label'> {
  icon: IconName;
  label: string;
  color?: keyof Omit<Colors, 'scheme'>;
  filled?: boolean;
  /** Posé sur une image : un rond clair, toujours lisible. */
  glass?: boolean;
  size?: number;
  /** Point discret, pour signaler du nouveau. */
  dot?: boolean;
}

export function IconButton({ icon, label, color, filled, glass, size = 24, dot, style, ...rest }: IconButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Touchable
      label={label}
      style={[styles.base, filled && styles.filled, glass && styles.glass, style]}
      hitSlop={4}
      {...rest}
    >
      <Icon name={icon} size={size} color={colors[color ?? (glass ? 'onGlass' : 'title')]} />
      {dot ? <View style={styles.dot} /> : null}
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  base: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: c.surface },
  glass: { width: 44, height: 44, backgroundColor: c.glass },
  dot: {
    position: 'absolute',
    top: 11,
    end: 12,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: c.warm,
    borderWidth: 1.5,
    borderColor: c.background,
  },
}));
