import { Platform } from 'react-native';

import { Row, Rows, Sheet, toast } from '@/design-system/components';
import { useI18n } from '@/i18n';
import type { Place } from '@/lib/domain';
import { directions, type MapApp, openLink } from '@/lib/links';

/** Android n'a pas l'application de cartes d'Apple. */
const APPS: readonly MapApp[] = Platform.OS === 'android' ? ['google', 'waze'] : ['apple', 'google', 'waze'];

/** Laisse choisir l'application de cartes : chacun a la sienne. */
export function GoSheet({ place, visible, onClose }: { place: Place; visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet visible={visible} title={t.place.goTitle} onClose={onClose}>
      <Rows>
        {APPS.map((app) => (
          <Row
            key={app}
            title={t.place[app]}
            onPress={() => {
              onClose();
              void openLink(directions[app](place)).then((opened) => opened || toast(t.errors.unknown, 'alert'));
            }}
          />
        ))}
      </Rows>
    </Sheet>
  );
}
