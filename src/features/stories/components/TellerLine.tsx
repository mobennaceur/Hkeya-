import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text, Touchable } from '@/design-system/components';
import { Door } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import type { TellerSummary } from '@/lib/domain';

/** Qui raconte : sa porte, son nom, sa région. Mène à sa page. */
export function TellerLine({ teller, trailing }: { teller: TellerSummary; trailing?: ReactNode }) {
  const { region, join } = useI18n();
  return (
    <View style={styles.row}>
      <Touchable
        accessibilityRole="link"
        label={join(teller.name, region(teller.region))}
        content={teller.name}
        onPress={() => router.navigate({ pathname: '/teller/[id]', params: { id: teller.id } })}
        style={styles.main}
      >
        <Door seed={teller.doorSeed} size={44} />
        <View style={styles.words}>
          <Text variant="label" content numberOfLines={1}>
            {teller.name}
          </Text>
          {teller.region ? (
            <Text variant="small" color="textSoft">
              {region(teller.region)}
            </Text>
          ) : null}
        </View>
      </Touchable>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  words: { flex: 1 },
});
