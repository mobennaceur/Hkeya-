import { onlineManager } from '@tanstack/react-query';

import { dropUnsentOutings } from '@/features/outings/queries';
import { usePreferences } from '@/features/preferences/store';
import { backend } from '@/services';
import { persister, queryClient } from '@/services/query';

/** Remet l'appareil dans l'état d'une première ouverture. La langue reste : la changer ne ferait qu'égarer la personne. */
export async function startOver() {
  dropUnsentOutings();
  await backend.wipe();
  onlineManager.setOnline(true);
  queryClient.clear();
  await persister.removeClient();
  const { locale } = usePreferences.getState();
  usePreferences.getState().reset();
  usePreferences.getState().set({ locale });
}
