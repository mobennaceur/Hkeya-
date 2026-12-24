import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useColors } from '../theme';

import { doorOf } from './door.ts';

/** Porte d'un conteur, à la place d'une photo : rien à téléverser, rien à modérer, et chacun reste reconnaissable. */
export const Door = memo(function Door({ seed, size }: { seed: number; size: number }) {
  const { frame, leaf, studs, seam } = doorOf(seed);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={frame.d} fill={frame.fill} />
      <Path d={leaf.d} fill={leaf.fill} />
      <Path d={seam.d} stroke={seam.stroke} strokeWidth={1.6} />
      <Path d={studs.d} fill={studs.fill} />
    </Svg>
  );
});

/** Porte pas encore peinte, pour un visiteur sans compte. */
export const BlankDoor = memo(function BlankDoor({ size }: { size: number }) {
  const colors = useColors();
  const { frame, leaf, studs, seam } = doorOf(8);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={frame.d} fill={colors.biscuit} stroke={colors.biscuitLine} strokeWidth={1.2} />
      <Path d={leaf.d} fill={colors.background} stroke={colors.biscuitLine} strokeWidth={1.2} />
      <Path d={seam.d} stroke={colors.biscuitLine} strokeWidth={1.2} />
      <Path d={studs.d} fill={colors.biscuitLine} />
    </Svg>
  );
});
