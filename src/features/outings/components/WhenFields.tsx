import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip, Row, Sheet, Stepper, Text } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { RegionList } from '@/features/places/components/StartPicker';
import { useI18n } from '@/i18n';
import { addDays, type Day, dateOf, nextSaturday, toClock, today, toMinutes } from '@/lib/days';
import type { Outing } from '@/lib/domain';
import { capital } from '@/lib/typeset';
import { useClock } from '@/lib/useClock';

import { DaySheet } from './sheets';

type When = Pick<Outing, 'day' | 'startsAt' | 'from'>;

const HALF_HOUR = 30;

/** Jour, heure et point de départ. Les jours proches se choisissent d'un geste, les autres dans un mois. */
export function WhenFields({ value, onChange }: { value: When; onChange: (patch: Partial<When>) => void }) {
  const styles = useStyles();
  const { t, clock, region, shortDate, longDate } = useI18n();
  const now = useClock(today);
  const [open, setOpen] = useState<'day' | 'from' | null>(null);
  const saturday = nextSaturday(now);
  const tomorrow = addDays(now, 1);
  const weekend = [saturday, addDays(saturday, 1)].filter((day) => day !== now && day !== tomorrow);
  const quick: [Day, string][] = [
    [now, t.time.today],
    [tomorrow, t.time.tomorrow],
    ...weekend.map((day): [Day, string] => [day, `${t.time.weekdays[dateOf(day).getDay()]!} ${dateOf(day).getDate()}`]),
  ];
  const listed = quick.some(([day]) => day === value.day);
  const minutes = toMinutes(value.startsAt);
  return (
    <View style={styles.stack}>
      <View style={styles.group}>
        <Text variant="label" color="title" style={styles.gutter}>
          {t.outing.when}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {listed ? null : (
            <Chip role="radio" selected title={shortDate(value.day, now)} onPress={() => setOpen('day')} />
          )}
          {quick.map(([day, title]) => (
            <Chip
              key={day}
              role="radio"
              title={capital(title)}
              selected={value.day === day}
              onPress={() => onChange({ day })}
            />
          ))}
          <Chip icon="outings" title={t.outing.otherDay} onPress={() => setOpen('day')} />
        </ScrollView>
        <Text variant="small" color="textSoft" style={styles.gutter} accessibilityLiveRegion="polite">
          {capital(longDate(value.day, now))}
        </Text>
      </View>
      <View style={[styles.line, styles.gutter]}>
        <Text variant="label" color="title" style={styles.fill}>
          {t.outing.startsAt}
        </Text>
        <Stepper
          label={t.outing.startsAt}
          value={clock(value.startsAt)}
          less={t.outing.earlier}
          more={t.outing.later}
          onLess={minutes >= HALF_HOUR ? () => onChange({ startsAt: toClock(minutes - HALF_HOUR) }) : undefined}
          onMore={
            minutes < 24 * 60 - HALF_HOUR ? () => onChange({ startsAt: toClock(minutes + HALF_HOUR) }) : undefined
          }
        />
      </View>
      <View style={styles.gutter}>
        <Row title={t.outing.from} value={region(value.from)} onPress={() => setOpen('from')} />
      </View>
      <DaySheet
        visible={open === 'day'}
        value={value.day}
        now={now}
        onPick={(day) => onChange({ day })}
        onClose={() => setOpen(null)}
      />
      <Sheet visible={open === 'from'} title={t.onboarding.fromTitle} onClose={() => setOpen(null)}>
        <RegionList
          label={t.onboarding.fromTitle}
          selected={value.from}
          onSelect={(from) => {
            onChange({ from });
            setOpen(null);
          }}
        />
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  stack: { gap: space.lg },
  group: { gap: space.sm },
  gutter: { paddingHorizontal: space.xl },
  fill: { flex: 1 },
  days: { gap: space.sm, paddingHorizontal: space.xl },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
}));
