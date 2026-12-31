import { memo } from 'react';
import { Path } from 'react-native-svg';

import { useColors } from '@/design-system/theme';
import { type RegionCode, REGIONS } from '@/lib/domain';

import { BEYOND, FARTHER, REGION_PATHS } from '../camera';

interface LandProps {
  /** Gouvernorats mis en avant. */
  picked?: ReadonlySet<RegionCode>;
  pickedColor?: string;
  onPress?: (region: RegionCode) => void;
  /** Le pays seul, sans ses voisins. */
  lone?: boolean;
}

/** La terre : pays voisins en retrait, 24 gouvernorats séparés par un filet clair qui ne grossit pas avec l'échelle. */
export const Land = memo(function Land({ picked, pickedColor, onPress, lone }: LandProps) {
  const colors = useColors();
  return (
    <>
      {lone ? null : (
        <>
          <Path d={FARTHER} fill={colors.landBeyond} />
          <Path d={BEYOND} fill={colors.landBeyond} />
        </>
      )}
      {REGIONS.map((code) => (
        <Path
          key={code}
          d={REGION_PATHS[code]}
          fill={picked?.has(code) ? (pickedColor ?? colors.landPicked) : colors.land}
          stroke={colors.coast}
          strokeWidth={1.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          onPress={onPress ? () => onPress(code) : undefined}
        />
      ))}
    </>
  );
});
