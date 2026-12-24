import { useEffect } from 'react';
import { type DimensionValue, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';

import { useReducedMotion } from '../motion';
import { makeStyles } from '../theme';
import { radius, space } from '../tokens';

/** Forme en terre cuite, à la place exacte du contenu attendu. Le battement dit que le chargement continue. */
export function Skeleton({
  width,
  height,
  rounded = radius.plate,
}: {
  width: DimensionValue;
  height: DimensionValue;
  rounded?: number;
}) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduced)
      pulse.set(withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [pulse, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return <Animated.View style={[styles.block, { width, height, borderRadius: rounded }, style]} />;
}

export function StoryRowSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Skeleton width={72} height={72} rounded={radius.tile} />
      <View style={styles.lines}>
        <Skeleton width="72%" height={18} />
        <Skeleton width="46%" height={13} />
        <Skeleton width="32%" height={13} />
      </View>
    </View>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  const { t } = useI18n();
  return (
    <View accessible accessibilityLabel={t.actions.loading} role="progressbar" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <StoryRowSkeleton key={i} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  block: { backgroundColor: c.biscuit },
  row: { flexDirection: 'row', gap: space.lg, paddingVertical: space.md, alignItems: 'center' },
  lines: { flex: 1, gap: space.sm },
}));
