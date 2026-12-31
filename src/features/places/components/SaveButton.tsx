import { type StyleProp, type ViewStyle } from 'react-native';

import { IconButton, toast } from '@/design-system/components';
import { useIsSaved, useSetSaved } from '@/features/notebook/queries';
import { useI18n } from '@/i18n';
import type { Place } from '@/lib/domain';

/** Garder un lieu, ou ne plus le garder. Posé sur une image. */
export function SaveButton({ place, style }: { place: Place; style?: StyleProp<ViewStyle> }) {
  const { t, of, join } = useI18n();
  const saved = useIsSaved(place.id);
  const { mutate } = useSetSaved();
  return (
    <IconButton
      glass
      size={21}
      icon={saved ? 'saveActive' : 'save'}
      label={join(saved ? t.place.unsave : t.place.save, of(place).name)}
      aria-pressed={saved}
      feedback="press"
      onPress={() => {
        mutate({ placeId: place.id, on: !saved });
        if (!saved) toast(t.place.savedToast, 'saveActive');
      }}
      style={style}
    />
  );
}
