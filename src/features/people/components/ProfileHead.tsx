import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Plate, Text } from '@/design-system/components';
import { Door } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import type { Teller } from '@/lib/domain';

/** En-tête d'un conteur : sa porte en grand, son nom, sa plaque de rue. */
export function ProfileHead({ teller, children }: { teller: Teller; children?: ReactNode }) {
  const { t, region } = useI18n();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Door seed={teller.doorSeed} size={128} />
        <View style={styles.words}>
          <Text variant="title" accessibilityRole="header" content>
            {teller.name}
          </Text>
          {teller.region ? <Plate>{region(teller.region)}</Plate> : null}
          <Text variant="small" color="textSoft">
            {t.profile.told(teller.storyCount)}
          </Text>
          <Text variant="small" color="textSoft">
            {t.profile.followers(teller.followerCount)}
          </Text>
        </View>
      </View>
      {teller.bio ? <Text content>{teller.bio}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg, paddingTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  words: { flex: 1, gap: space.xs + 2 },
});
