import { useMemo } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';

import { Text } from '@/design-system/components';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { Land } from '@/features/map/components/Land';
import { browse } from '@/features/map/store';
import { placeById } from '@/features/places/catalogue';
import { useI18n } from '@/i18n';
import { type RegionCode, REGIONS, type Visit } from '@/lib/domain';

/** Le pays se colore gouvernorat par gouvernorat. Toucher un gouvernorat montre ce qu'on peut y voir. */
export function Passport({ visits }: { visits: readonly Visit[] }) {
  const styles = useStyles();
  const colors = useColors();
  const { t, region, join } = useI18n();
  const seen = useMemo(
    () => new Set<RegionCode>(visits.flatMap((visit) => placeById(visit.placeId)?.region ?? [])),
    [visits],
  );
  const names = REGIONS.filter((code) => seen.has(code)).map(region);
  const text = !seen.size
    ? t.notebook.passportEmpty
    : seen.size === REGIONS.length
      ? t.notebook.passportDone
      : join(...names);
  return (
    <View style={styles.card}>
      <View style={styles.map} aria-hidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox="-4 24 416 852">
          <Land lone picked={seen} pickedColor={colors.accent} onPress={(code) => browse({ region: code })} />
        </Svg>
      </View>
      <View style={styles.words}>
        <Text variant="item" accessibilityRole="header">
          {t.notebook.passport}
        </Text>
        <Text variant="hero" color="accentText" maxFontSizeMultiplier={1.2}>
          {seen.size}
        </Text>
        <Text variant="smallStrong" color="title" style={styles.count}>
          {t.notebook.passportCount(seen.size)}
        </Text>
        <Text variant="small" color="textSoft">
          {text}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: {
    flexDirection: 'row',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: c.surface,
  },
  map: { width: 138, aspectRatio: 416 / 852, direction: 'ltr' },
  words: { flex: 1, justifyContent: 'center', gap: space.xs },
  count: { marginBottom: space.sm },
}));
