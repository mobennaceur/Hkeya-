import { router } from 'expo-router';

import { ConfirmBody, toast } from '@/design-system/components';
import { useSetBlocked } from '@/features/people/queries';
import { player, usePlayer } from '@/features/player/store';
import { useI18n } from '@/i18n';
import type { TellerSummary } from '@/lib/domain';
import { useOnScreen } from '@/lib/useOnScreen';

/** Confirmation d'un blocage, à poser dans une feuille. Une fois la personne bloquée, on quitte ses écrans d'un coup. */
export function BlockForm({ person, onClose }: { person: TellerSummary; onClose: () => void }) {
  const { t } = useI18n();
  const onScreen = useOnScreen();
  const block = useSetBlocked(() => {
    onClose();
    if (usePlayer.getState().story?.teller.id === person.id) player.close();
    toast(t.safety.blocked(person.name), 'block');
    if (!onScreen()) return;
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  });
  return (
    <ConfirmBody
      text={t.safety.blockText}
      action={t.safety.blockConfirm}
      loading={block.isPending}
      onClose={onClose}
      onConfirm={() => block.mutate({ id: person.id, on: true })}
    />
  );
}
