import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useI18n } from '@/i18n';

import { type IconDrawing, type IconName, icons } from './paths';

interface IconProps {
  name: IconName;
  color: string;
  size?: number;
}

export const Icon = memo(function Icon({ name, color, size = 24 }: IconProps) {
  const { isRTL } = useI18n();
  const drawing: IconDrawing = icons[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={[styles.icon, drawing.directional && isRTL && styles.mirrored]}
    >
      {drawing.fill?.map((d) => (
        <Path key={d} d={d} fill={color} />
      ))}
      {drawing.stroke?.map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
});

const styles = StyleSheet.create({ icon: { flexShrink: 0 }, mirrored: { transform: [{ scaleX: -1 }] } });
