import { onlineManager } from '@tanstack/react-query';

import { useGuestProgress, useUnsent } from '@/features/library/progress';
import { player } from '@/features/player/store';
import { usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import { backend } from '@/services';
import { persister, queryClient } from '@/services/query';

/** Remet l'appareil dans l'état d'une première ouverture. N'existe qu'en démonstration. */
export async function resetDemo() {
  player.close();
  await backend.demo?.reset();
  useDrafts.setState({ drafts: [] });
  useGuestProgress.setState({ entries: [] });
  useUnsent.setState({ userId: null, entries: [] });
  onlineManager.setOnline(true);
  queryClient.clear();
  await persister.removeClient();
  const { locale } = usePreferences.getState();
  usePreferences.getState().reset();
  usePreferences.getState().set({ locale });
}
