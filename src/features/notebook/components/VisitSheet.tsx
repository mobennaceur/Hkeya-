import { useState } from 'react';
import { View } from 'react-native';

import { Button, DayPicker, Sheet, TextField, toast } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import { addDays, today } from '@/lib/days';
import { LIMITS, type Place, type Visit } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { useClock } from '@/lib/useClock';

import { useRemoveVisit, useSaveVisit } from '../queries';

interface VisitSheetProps {
  place: Place;
  visit: Visit | undefined;
  visible: boolean;
  onClose: () => void;
}

/** « J'y suis allé » : le jour, et une ligne pour plus tard. */
export function VisitSheet({ place, visit, visible, onClose }: VisitSheetProps) {
  const { t } = useI18n();
  const now = useClock(today);
  const [day, setDay] = useState(visit?.day ?? now);
  const [note, setNote] = useState(visit?.note ?? '');
  const save = useSaveVisit();
  const remove = useRemoveVisit();
  return (
    <Sheet visible={visible} title={t.visit.title} onClose={onClose}>
      <DayPicker value={day} now={now} to={now} from={addDays(now, -3650)} onChange={setDay} />
      <TextField
        label={t.outing.note}
        example={t.visit.note}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={LIMITS.noteMax}
      />
      <View style={{ gap: space.sm }}>
        <Button
          wide
          title={t.visit.save}
          onPress={() => {
            save.mutate({ placeId: place.id, day, note });
            haptics.success();
            onClose();
            toast(t.visit.saved, 'check');
          }}
        />
        {visit ? (
          <Button
            wide
            kind="quiet"
            title={t.visit.remove}
            onPress={() => {
              remove.mutate(place.id);
              onClose();
              toast(t.visit.removed, 'check');
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
