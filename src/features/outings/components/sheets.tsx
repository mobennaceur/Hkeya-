import { useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Chip,
  DayPicker,
  Row,
  Rows,
  SearchField,
  Sheet,
  Stepper,
  Text,
  TextField,
} from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { useSaved } from '@/features/notebook/queries';
import { placeById } from '@/features/places/catalogue';
import { openPlace, PlaceRow } from '@/features/places/components/cards';
import { NO_FILTER, searchPlaces } from '@/features/places/search';
import { road } from '@/features/places/travel';
import { useI18n } from '@/i18n';
import { oneLine } from '@/lib/clean';
import { addDays, type Day } from '@/lib/days';
import { LIMITS, type Place, type Point, type Stop } from '@/lib/domain';

interface PlaceSheetProps {
  visible: boolean;
  title: string;
  /** D'où l'on compte la route : la dernière étape, ou le point de départ. */
  near: Point;
  /** Déjà dans la journée : on ne les propose plus. */
  without?: readonly string[];
  onPick: (place: Place) => void;
  onClose: () => void;
}

/** Au-delà, un lieu de plus ne tient pas dans la journée. */
const SAME_DAY = 90;

/** Choisir un lieu pour une sortie : les gardés d'abord, puis les plus proches. */
export function PlaceSheet({ visible, title, near, without = [], onPick, onClose }: PlaceSheetProps) {
  const styles = useStyles();
  const { t, duration } = useI18n();
  const [q, setQ] = useState('');
  const { data: saved } = useSaved();
  const places = useMemo(() => {
    const found = searchPlaces({ ...NO_FILTER, q }, near, 1).filter((place) => !without.includes(place.id));
    // Un lieu gardé passe devant s'il tient dans la même journée ; pour une première étape, il passe toujours devant.
    const kept = (place: Place) =>
      Number((saved?.includes(place.id) ?? false) && (!without.length || road(near, place).minutes <= SAME_DAY));
    return q.trim() ? found : [...found].sort((a, b) => kept(b) - kept(a));
  }, [near, q, saved, without]);
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <SearchField label={t.map.search} value={q} onChangeText={setQ} />
      <View style={styles.list}>
        {places.map((place) => {
          const { minutes } = road(near, place);
          return (
            <PlaceRow
              key={place.id}
              place={place}
              meta={minutes ? t.facts.road(duration(minutes)) : null}
              onPress={() => {
                onPick(place);
                setQ('');
                onClose();
              }}
            />
          );
        })}
        {places.length ? null : <Text color="textSoft">{t.map.emptyTitle}</Text>}
      </View>
    </Sheet>
  );
}

const STEP = 15;
const [SHORTEST, LONGEST] = [15, 12 * 60];

interface StopSheetProps {
  stop: Stop | null;
  visible: boolean;
  first: boolean;
  last: boolean;
  onChange: (patch: Partial<Stop>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** Régler une étape : combien de temps, à quel moment, ou plus du tout. */
export function StopSheet({ stop, visible, first, last, onChange, onMove, onRemove, onClose }: StopSheetProps) {
  const styles = useStyles();
  const { t, of, duration } = useI18n();
  if (!stop) return null;
  const place = placeById(stop.placeId);
  const { minutes } = stop;
  const length = place ? t.outing.stay : t.outing.breakLength;
  return (
    <Sheet visible={visible} title={place ? of(place).name : stop.label} content={!place} onClose={onClose}>
      <View style={styles.line}>
        <Text variant="label" color="title" style={styles.fill}>
          {length}
        </Text>
        <Stepper
          label={length}
          value={duration(minutes)}
          less={t.outing.shorter}
          more={t.outing.longer}
          onLess={minutes > SHORTEST ? () => onChange({ minutes: Math.max(SHORTEST, minutes - STEP) }) : undefined}
          onMore={minutes < LONGEST ? () => onChange({ minutes: Math.min(LONGEST, minutes + STEP) }) : undefined}
        />
      </View>
      <Rows>
        {first ? null : <Row icon="arrowUp" color="title" title={t.outing.up} onPress={() => onMove(-1)} />}
        {last ? null : <Row icon="arrowDown" color="title" title={t.outing.down} onPress={() => onMove(1)} />}
        {place ? (
          <Row
            icon="map"
            color="title"
            title={t.outing.seePlace}
            onPress={() => {
              onClose();
              openPlace(place);
            }}
          />
        ) : null}
        <Row
          icon="trash"
          color="danger"
          title={t.actions.remove}
          onPress={() => {
            onClose();
            onRemove();
          }}
        />
      </Rows>
    </Sheet>
  );
}

interface BreakSheetProps {
  visible: boolean;
  onAdd: (label: string, minutes: number) => void;
  onClose: () => void;
}

/** Une pause a un nom et une durée. Quatre propositions, ou ce que la personne écrit. */
export function BreakSheet({ visible, onAdd, onClose }: BreakSheetProps) {
  const styles = useStyles();
  const { t, duration } = useI18n();
  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState(60);
  const ready = oneLine(label);
  const close = () => {
    setLabel('');
    setMinutes(60);
    onClose();
  };
  return (
    <Sheet visible={visible} title={t.outing.addBreak} onClose={close}>
      <TextField label={t.outing.breakName} value={label} onChangeText={setLabel} maxLength={LIMITS.labelMax} />
      <View style={styles.chips}>
        {t.outing.breaks.map((idea) => (
          <Chip key={idea} title={idea} selected={ready === idea} onPress={() => setLabel(idea)} />
        ))}
      </View>
      <View style={styles.line}>
        <Text variant="label" color="title" style={styles.fill}>
          {t.outing.breakLength}
        </Text>
        <Stepper
          label={t.outing.breakLength}
          value={duration(minutes)}
          less={t.outing.shorter}
          more={t.outing.longer}
          onLess={minutes > SHORTEST ? () => setMinutes(minutes - STEP) : undefined}
          onMore={minutes < LONGEST ? () => setMinutes(minutes + STEP) : undefined}
        />
      </View>
      <Button
        wide
        title={t.actions.add}
        disabled={!ready}
        onPress={() => {
          onAdd(ready, minutes);
          close();
        }}
      />
    </Sheet>
  );
}

interface DaySheetProps {
  visible: boolean;
  value: Day;
  now: Day;
  onPick: (day: Day) => void;
  onClose: () => void;
}

export function DaySheet({ visible, value, now, onPick, onClose }: DaySheetProps) {
  const { t } = useI18n();
  return (
    <Sheet visible={visible} title={t.outing.when} onClose={onClose}>
      <DayPicker
        value={value}
        now={now}
        from={value < now ? value : now}
        to={addDays(now, 730)}
        onChange={(day) => {
          onPick(day);
          onClose();
        }}
      />
    </Sheet>
  );
}

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  list: { gap: space.lg, paddingTop: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));
