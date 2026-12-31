import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, IconButton, Rows, Sheet, SwitchRow, Text } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { RegionList } from '@/features/places/components/StartPicker';
import { countFilters, NO_FILTER, type PlaceFilters } from '@/features/places/search';
import { useI18n } from '@/i18n';
import { KINDS, type Kind } from '@/lib/domain';

/** Temps de route proposés, en minutes. */
const WITHIN = [60, 90, 120, 180] as const;

interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: PlaceFilters;
  onChange: (patch: Partial<PlaceFilters>) => void;
  /** Nombre de lieux que ces réglages laissent : le bouton le dit avant qu'on referme. */
  count: number;
}

/** Tous les réglages au même endroit. La carte, derrière, suit chaque choix. */
export function FilterSheet({ visible, onClose, filters, onChange, count }: FilterSheetProps) {
  const styles = useStyles();
  const { t, kind, region, duration } = useI18n();
  const [choosingRegion, setChoosingRegion] = useState(false);
  const toggle = (code: Kind) =>
    onChange({
      kinds: filters.kinds.includes(code) ? filters.kinds.filter((k) => k !== code) : [...filters.kinds, code],
    });
  const close = () => {
    onClose();
    setChoosingRegion(false);
  };

  if (choosingRegion)
    return (
      <Sheet visible={visible} title={t.map.region} onClose={() => setChoosingRegion(false)}>
        <Button
          compact
          kind="quiet"
          flush="start"
          title={t.map.allRegions}
          onPress={() => {
            onChange({ region: null });
            setChoosingRegion(false);
          }}
        />
        <RegionList
          label={t.map.region}
          selected={filters.region}
          onSelect={(code) => {
            onChange({ region: code });
            setChoosingRegion(false);
          }}
        />
      </Sheet>
    );

  return (
    <Sheet visible={visible} title={t.map.filters} onClose={close}>
      <Group title={t.map.kind}>
        <View style={styles.chips}>
          {KINDS.map((code) => (
            <Chip
              key={code}
              role="checkbox"
              icon={code}
              title={kind(code)}
              selected={filters.kinds.includes(code)}
              onPress={() => toggle(code)}
            />
          ))}
        </View>
      </Group>
      <Group title={t.map.within}>
        <View style={styles.chips} role="radiogroup" aria-label={t.map.within}>
          <Chip
            role="radio"
            title={t.map.any}
            selected={filters.within === null}
            onPress={() => onChange({ within: null })}
          />
          {WITHIN.map((minutes) => (
            <Chip
              key={minutes}
              role="radio"
              title={duration(minutes)}
              selected={filters.within === minutes}
              onPress={() => onChange({ within: minutes })}
            />
          ))}
        </View>
      </Group>
      <Group title={t.map.region}>
        <View style={styles.region}>
          <Chip
            icon="map"
            title={filters.region ? region(filters.region) : t.map.allRegions}
            selected={filters.region !== null}
            onPress={() => setChoosingRegion(true)}
          />
          {filters.region ? (
            <IconButton icon="close" size={20} label={t.actions.clear} onPress={() => onChange({ region: null })} />
          ) : null}
        </View>
      </Group>
      <Group title={t.map.also}>
        <Rows>
          <SwitchRow title={t.map.season} value={filters.season} onChange={(season) => onChange({ season })} />
          <SwitchRow title={t.map.free} value={filters.free} onChange={(free) => onChange({ free })} />
          <SwitchRow title={t.map.kids} value={filters.kids} onChange={(kids) => onChange({ kids })} />
          <SwitchRow title={t.map.easy} value={filters.easy} onChange={(easy) => onChange({ easy })} />
        </Rows>
      </Group>
      <View style={styles.end}>
        <Button wide title={t.map.show(count)} disabled={!count} onPress={close} />
        {countFilters(filters) ? (
          <Button wide kind="quiet" title={t.map.reset} onPress={() => onChange({ ...NO_FILTER, q: filters.q })} />
        ) : null}
      </View>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <Text variant="label" color="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  group: { gap: space.sm + 2, paddingBottom: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  region: { flexDirection: 'row', alignItems: 'center' },
  end: { gap: space.xs, paddingTop: space.xs },
}));
