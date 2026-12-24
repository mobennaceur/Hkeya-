import { View } from 'react-native';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { type Colors, radius, TOUCH } from '../tokens';

import { Text } from './Text';
import { Touchable, type TouchableProps } from './Touchable';

interface IconButtonProps extends Omit<TouchableProps, 'children' | 'label'> {
  icon: IconName;
  label: string;
  color?: keyof Omit<Colors, 'scheme'>;
  filled?: boolean;
  size?: number;
  /** Point discret, pour signaler du nouveau. */
  dot?: boolean;
  /** Deux caractères au centre du dessin : « 15 » dans la flèche qui recule. */
  caption?: string;
}

export function IconButton({
  icon,
  label,
  color = 'text',
  filled,
  size = 24,
  dot,
  caption,
  style,
  ...rest
}: IconButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Touchable label={label} style={[styles.base, filled && styles.filled, style]} hitSlop={4} {...rest}>
      <Icon name={icon} size={size} color={colors[color]} />
      {caption ? (
        <View style={styles.caption} aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
          <Text variant="caption" maxFontSizeMultiplier={1} maxScale={1}>
            {caption}
          </Text>
        </View>
      ) : null}
      {dot ? <View style={styles.dot} /> : null}
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  base: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: c.surfaceSoft },
  caption: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
