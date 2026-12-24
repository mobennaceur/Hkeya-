import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { useReducedMotion } from '@/design-system/motion';
import { useColors } from '@/design-system/theme';
import { motion } from '@/design-system/tokens';

/** Arc outrepassé, 100 sur 110, posé au sol. */
const ARCH = 'M8 110V66.6A46 46 0 1 1 92 66.6V110Z';
const RINGS = [0, 1, 2] as const;

/** Clous le long de l'arc et des montants, comme sur une porte de Sidi Bou Saïd. */
const STUDS = [
  ...Array.from({ length: 11 }, (_, i) => {
    const angle = Math.PI * (1 + i / 10);
    return [50 + 37 * Math.cos(angle), 47 + 37 * Math.sin(angle)];
  }),
  ...[61, 75, 89, 103].flatMap((y) => [
    [17, y],
    [83, y],
  ]),
]
  .map(([x, y]) => `M${(x! - 2.1).toFixed(2)} ${y!.toFixed(2)}a2.1 2.1 0 1 1 4.2 0a2.1 2.1 0 1 1-4.2 0Z`)
  .join('');

interface VoiceDoorProps {
  size: number;
  /** Volume de la voix, de 0 à 1. */
  level: number;
  active: boolean;
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}

/** La porte s'ouvre sur la voix : trois arcs s'écartent avec le volume. C'est le retour visuel qui prouve que le micro entend. */
export function VoiceDoor({ size, level, active, icon, label, disabled, onPress }: VoiceDoorProps) {
  const colors = useColors();
  return (
    <View style={[styles.frame, { width: size * 1.7, height: size * 1.32 }]}>
      {RINGS.map((i) => (
        <Ring key={i} index={i} size={size} level={active ? level : 0} active={active} color={colors.warm} />
      ))}
      <Touchable label={label} disabled={disabled} onPress={onPress} style={{ width: size, height: size * 1.1 }}>
        <Svg width={size} height={size * 1.1} viewBox="0 0 100 110" style={StyleSheet.absoluteFill} aria-hidden>
          <Path d={ARCH} fill={colors.warm} />
          <Path d={STUDS} fill={colors.onWarm} fillOpacity={0.55} />
        </Svg>
        <View style={styles.icon}>
          <Icon name={icon} size={size * 0.36} color={colors.onWarm} />
        </View>
      </Touchable>
    </View>
  );
}

function Ring({
  index,
  size,
  level,
  active,
  color,
}: {
  index: number;
  size: number;
  level: number;
  active: boolean;
  color: string;
}) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0);
  useEffect(() => {
    const reach = 1 + (0.1 + index * 0.13) * (0.35 + level * 0.9);
    scale.set(reduced ? 1 + 0.1 * (index + 1) : withTiming(active ? reach : 1, { duration: motion.instant }));
    // Mouvement réduit : seule l'opacité suit la voix.
    opacity.set(
      withTiming(active ? (0.34 - index * 0.09) * (reduced ? 0.3 + level : 1) : 0, { duration: motion.instant }),
    );
  }, [active, index, level, opacity, reduced, scale]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.ring, { width: size, height: size * 1.1 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 110" aria-hidden>
        <Path d={ARCH} fill={color} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'flex-end' },
  ring: { position: 'absolute', bottom: 0, transformOrigin: 'bottom' },
  icon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
