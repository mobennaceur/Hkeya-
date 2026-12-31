import { useState } from 'react';
import { View } from 'react-native';

import { Button, Options, SearchField, Sheet, Text } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { usePreferences } from '@/features/preferences/store';
import { useI18n } from '@/i18n';
import { LOCALES } from '@/i18n/locales';
import { type RegionCode, REGIONS } from '@/lib/domain';
import { whereAmI } from '@/lib/position';
import { matches } from '@/lib/search';

import { regionNear } from '../origin';

interface RegionListProps {
  label: string;
  selected: RegionCode | null;
  onSelect: (region: RegionCode) => void;
}

/** Les 24 gouvernorats, et de quoi chercher dans n'importe laquelle des trois langues. */
export function RegionList({ label, selected, onSelect }: RegionListProps) {
  const { t, region } = useI18n();
  const [q, setQ] = useState('');
  const names = (code: RegionCode) =>
    Object.values(LOCALES)
      .map(({ messages }) => messages.regions[code])
      .join(' ');
  const found = REGIONS.filter((code) => matches(names(code), q));
  return (
    <View style={{ gap: space.sm }}>
      <SearchField label={t.start.search} value={q} onChangeText={setQ} />
      <Options
        label={label}
        options={found.map((code) => ({ value: code, title: region(code) }))}
        selected={selected}
        onSelect={onSelect}
      />
    </View>
  );
}

/** D'où l'on part : la position du téléphone si la personne le veut, sinon un gouvernorat. */
export function StartPicker({ label, onDone }: { label: string; onDone?: () => void }) {
  const { t } = useI18n();
  const from = usePreferences((s) => s.from);
  const here = usePreferences((s) => s.here);
  const set = usePreferences((s) => s.set);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'abroad' | null>(null);

  const locate = async () => {
    setLocating(true);
    setProblem(null);
    const point = await whereAmI();
    setLocating(false);
    if (point === 'denied') return setProblem('denied');
    const region = regionNear(point);
    if (!region) return setProblem('abroad');
    set({ here: point, from: region });
    onDone?.();
  };

  return (
    <View style={{ gap: space.md }}>
      <Button
        wide
        kind="secondary"
        icon="locate"
        title={locating ? t.start.locating : t.start.useHere}
        loading={locating}
        onPress={() => void locate()}
      />
      {problem ? (
        <Text variant="small" color="warmText" accessibilityLiveRegion="polite">
          {t.start[problem]}
        </Text>
      ) : null}
      <RegionList
        label={label}
        selected={here ? null : from}
        onSelect={(region) => {
          set({ from: region, here: null });
          onDone?.();
        }}
      />
    </View>
  );
}

export function StartSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet visible={visible} title={t.onboarding.fromTitle} onClose={onClose}>
      <StartPicker label={t.onboarding.fromTitle} onDone={onClose} />
    </Sheet>
  );
}
