import { type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { GROUT, MAX_WIDTH } from '@/design-system/tokens';

/** Côté d'un carreau quand trois tiennent bord à bord dans la largeur de l'écran. */
export function useThird(): number {
  const { width } = useWindowDimensions();
  return (Math.min(width, MAX_WIDTH) - 2 * GROUT) / 3;
}

/** Pan de mur bord à bord : un grand carreau et deux petits. C'est la signature visuelle de l'accueil et des histoires. */
export function TileBand({ big, top, bottom }: { big: ReactNode; top: ReactNode; bottom: ReactNode }) {
  const third = useThird();
  return (
    <View style={styles.band}>
      <View style={{ width: third * 2 + GROUT }}>{big}</View>
      <View style={{ width: third, gap: GROUT }}>
        {top}
        {bottom}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ band: { flexDirection: 'row', gap: GROUT } });
