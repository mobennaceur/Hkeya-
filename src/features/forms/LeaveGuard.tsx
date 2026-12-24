import { usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Confirm, goBack } from '@/design-system/components';
import { useI18n } from '@/i18n';

/** Quitte l'écran une fois l'enregistrement réussi. Passer par un effet laisse au verrou le temps de se lever. */
export function useLeaveWhen(saved: boolean, say: () => void) {
  const latest = useRef(say);
  useEffect(() => {
    latest.current = say;
  });
  useEffect(() => {
    if (!saved) return;
    latest.current();
    goBack();
  }, [saved]);
}

/** Retient une personne qui quitte un formulaire modifié, quel que soit son geste : croix, balayage ou bouton retour. */
export function LeaveGuard({ changed }: { changed: boolean }) {
  const { t } = useI18n();
  const [asked, setAsked] = useState<{ repeat: () => void } | null>(null);
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(changed && !leaving, ({ repeat }) => setAsked({ repeat }));
  return (
    <Confirm
      visible={asked !== null}
      title={t.form.leaveTitle}
      text={t.form.leaveText}
      action={t.form.leave}
      cancel={t.form.stay}
      onClose={() => setAsked(null)}
      onConfirm={() => {
        setLeaving(true);
        setAsked(null);
        asked?.repeat();
      }}
    />
  );
}
