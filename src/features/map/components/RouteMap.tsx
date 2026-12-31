import { useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { makeStyles, useColors } from '@/design-system/theme';
import { radius } from '@/design-system/tokens';
import { directionProps } from '@/i18n';
import type { Point } from '@/lib/domain';

import { fit, project, type Size, toScreen } from '../camera';

import { Land } from './Land';

/** Tracé de la journée sur la carte : le départ, les étapes dans l'ordre, le retour. Une image, pas une commande. */
export function RouteMap({
  home,
  stops,
  style,
}: {
  home: Point;
  stops: readonly Point[];
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [size, setSize] = useState<Size | null>(null);
  const points = [home, ...stops].map(project);
  const camera = size && fit(points, size, { top: 34, bottom: 34, side: 44 }, 5);
  const screen = camera ? points.map((point) => toScreen(point, camera, size)) : [];
  const line = [...screen, screen[0]!]
    .filter(Boolean)
    .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  return (
    <View
      {...directionProps('ltr')}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, style]}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
    >
      {size && camera ? (
        <>
          <Svg
            width={size.width}
            height={size.height}
            viewBox={`${camera.x - size.width / 2 / camera.k} ${camera.y - size.height / 2 / camera.k} ${size.width / camera.k} ${size.height / camera.k}`}
          >
            <Land />
          </Svg>
          <Svg width={size.width} height={size.height} style={styles.over}>
            <Polyline
              points={line}
              fill="none"
              stroke={colors.title}
              strokeWidth={2.5}
              strokeDasharray="1 7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {screen.map(({ x, y }, i) => (
              <Circle
                key={i}
                cx={x}
                cy={y}
                r={i ? 8 : 7}
                fill={i ? colors.warm : colors.title}
                stroke={colors.surface}
                strokeWidth={2.5}
              />
            ))}
          </Svg>
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  frame: { height: 190, borderRadius: radius.card, backgroundColor: c.sea, overflow: 'hidden', direction: 'ltr' },
  over: { position: 'absolute', top: 0, start: 0 },
}));
