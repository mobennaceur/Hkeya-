import { View } from 'react-native';

import { Text } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import type { Place } from '@/lib/domain';

import { useOrigin } from '../origin';
import { road } from '../travel';

/** Trois repères avant de lire quoi que ce soit : la route, le temps sur place, le bon moment. */
export function Facts({ place }: { place: Place }) {
  const styles = useStyles();
  const colors = useColors();
  const { t, join, duration, region } = useI18n();
  const { point, region: from, here } = useOrigin();
  const { minutes } = road(point, place);
  const facts: { icon: IconName; value: string; label: string }[] = [
    { icon: 'clock', value: duration(place.hours * 60), label: t.facts.onSite },
    { icon: place.moment === 'evening' ? 'sunset' : 'sun', value: t.moments[place.moment], label: t.facts.bestMoment },
  ];
  if (minutes)
    facts.unshift({
      icon: 'car',
      value: duration(minutes),
      label: here ? t.facts.fromHere : t.facts.fromTown(region(from)),
    });
  return (
    <View style={styles.facts}>
      {facts.map(({ icon, value, label }) => (
        <View key={icon} style={styles.fact} accessible accessibilityLabel={join(value, label)}>
          <Icon name={icon} size={22} color={colors.title} />
          <View style={styles.words}>
            <Text variant="label" color="title">
              {value}
            </Text>
            <Text variant="small" color="textFaint" style={styles.label}>
              {label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Douze mois, les bons en plein : on voit d'un coup d'œil si c'est le moment. */
export function Months({ months, current }: { months: readonly number[]; current: number }) {
  const styles = useStyles();
  const { t, join } = useI18n();
  const names = t.time.months;
  return (
    <View style={styles.months} accessible accessibilityLabel={join(...months.map((month) => names[month - 1]!))}>
      {names.map((name, i) => {
        const good = months.includes(i + 1);
        return (
          <View key={name} style={[styles.month, good && styles.good]}>
            <Text
              variant="smallStrong"
              color={good ? 'onPrimary' : 'textFaint'}
              align="center"
              maxScale={1}
              maxFontSizeMultiplier={1.1}
            >
              {name.slice(0, 1).toUpperCase()}
            </Text>
            {i + 1 === current ? <View style={styles.now} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
    columnGap: space.sm,
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  words: { flexShrink: 1 },
  label: { marginTop: -2 },
  months: { flexDirection: 'row', gap: 3 },
  month: {
    flex: 1,
    height: 40,
    borderRadius: radius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceSoft,
  },
  good: { backgroundColor: c.primary },
  now: { position: 'absolute', bottom: -9, width: 6, height: 6, borderRadius: 3, backgroundColor: c.warm },
}));
