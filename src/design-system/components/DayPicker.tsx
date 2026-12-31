import { useState } from 'react';
import { View } from 'react-native';

import { monthGrid, useI18n } from '@/i18n';
import { type Day, dateOf } from '@/lib/days';
import { capital } from '@/lib/typeset';

import { makeStyles } from '../theme';
import { radius, space } from '../tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { Touchable } from './Touchable';

interface DayPickerProps {
  value: Day;
  now: Day;
  onChange: (day: Day) => void;
  /** Bornes, incluses. */
  from?: Day;
  to?: Day;
}

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

/** Un mois à la fois, lundi en tête comme sur les calendriers du pays. Les jours hors bornes restent visibles mais fermés. */
export function DayPicker({ value, now, onChange, from, to }: DayPickerProps) {
  const styles = useStyles();
  const { t, longDate } = useI18n();
  const [shown, setShown] = useState({ year: dateOf(value).getFullYear(), month: dateOf(value).getMonth() + 1 });
  const prefix = `${shown.year}-${String(shown.month).padStart(2, '0')}`;
  const turn = (by: number) =>
    setShown(({ year, month }) => {
      const next = new Date(year, month - 1 + by, 1);
      return { year: next.getFullYear(), month: next.getMonth() + 1 };
    });
  const closed = (day: Day) => (from !== undefined && day < from) || (to !== undefined && day > to);
  const days = monthGrid(shown.year, shown.month);
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <IconButton
          icon="back"
          size={20}
          label={t.outing.previousMonth}
          disabled={from !== undefined && `${prefix}-01` <= from}
          onPress={() => turn(-1)}
        />
        <Text variant="item" align="center" style={styles.fill} accessibilityLiveRegion="polite">
          {`${capital(t.time.months[shown.month - 1]!)} ${shown.year}`}
        </Text>
        <IconButton
          icon="forward"
          size={20}
          label={t.outing.nextMonth}
          disabled={to !== undefined && `${prefix}-31` >= to}
          onPress={() => turn(1)}
        />
      </View>
      <View style={styles.week} aria-hidden>
        {MONDAY_FIRST.map((day) => (
          <Text key={day} variant="small" color="textFaint" align="center" style={styles.cellText} maxScale={1}>
            {t.time.weekdaysShort[day]!.slice(0, 3).replace('.', '')}
          </Text>
        ))}
      </View>
      {Array.from({ length: days.length / 7 }, (_, week) => (
        <View key={days[week * 7]} style={styles.week}>
          {days.slice(week * 7, week * 7 + 7).map((day) => {
            const inside = day.startsWith(prefix);
            if (!inside) return <View key={day} style={styles.cell} />;
            const selected = day === value;
            return (
              <Touchable
                key={day}
                label={longDate(day, now)}
                aria-pressed={selected}
                aria-current={day === now ? 'date' : undefined}
                disabled={closed(day)}
                feedback="select"
                onPress={() => onChange(day)}
                style={styles.cell}
              >
                <View style={[styles.day, day === now && styles.today, selected && styles.selected]}>
                  <Text variant="label" color={selected ? 'onPrimary' : 'text'} align="center" maxScale={1.15}>
                    {Number(day.slice(8))}
                  </Text>
                </View>
              </Touchable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: { gap: space.xxs },
  head: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  week: { flexDirection: 'row' },
  cellText: { flex: 1 },
  cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 42, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: c.warm },
  selected: { backgroundColor: c.primary, borderColor: c.primary },
}));
