import { useEffect } from 'react';
import { type DimensionValue, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';

import { useReducedMotion } from '../motion';
import { makeStyles } from '../theme';
import { radius, space } from '../tokens';

/** Forme couleur sable, à la place exacte du contenu attendu. Le battement dit que le chargement continue. */
export function Skeleton({
  width,
  height,
  rounded = radius.small,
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

function Busy({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={t.actions.loading} role="progressbar" aria-busy style={styles.stack}>
      {children}
    </View>
  );
}

/** Une liste qui arrive : vignette, titre, détail. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  const styles = useStyles();
  return (
    <Busy>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width={84} height={96} rounded={radius.field} />
          <View style={styles.lines}>
            <Skeleton width="72%" height={20} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="42%" height={14} />
          </View>
        </View>
      ))}
    </Busy>
  );
}

/** Une grande carte qui arrive. */
export function CardSkeleton({ height = 160, count = 1 }: { height?: number; count?: number }) {
  return (
    <Busy>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} width="100%" height={height} rounded={radius.card} />
      ))}
    </Busy>
  );
}

const useStyles = makeStyles((c) => ({
  block: { backgroundColor: c.placeholder },
  stack: { gap: space.lg },
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  lines: { flex: 1, gap: space.sm + 2 },
}));
