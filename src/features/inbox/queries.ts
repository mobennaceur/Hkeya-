import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { sameAccount, useIsMember } from '@/features/auth/session';
import type { InboxItem, InboxSettings } from '@/lib/domain';
import { backend } from '@/services';
import { keys } from '@/services/query';

export const useInbox = () =>
  useQuery({
    queryKey: keys.inbox,
    queryFn: () => backend.inbox.list(),
    enabled: useIsMember(),
    staleTime: 30_000,
    refetchOnMount: 'always',
  });

export const useUnreadCount = () => useInbox().data?.filter((i) => !i.readAt).length ?? 0;

/** Une notification, ou toutes si aucune n'est donnée. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) => backend.inbox.markRead(id),
    // Ouvrir une notification la marque au passage. Si cela échoue, son point reste et la fois suivante suffira : rien à annoncer.
    meta: { quiet: (id) => id !== undefined },
    onMutate: sameAccount,
    onSuccess: (_done, id, still) => {
      if (!still()) return;
      const readAt = new Date().toISOString();
      client.setQueryData<readonly InboxItem[]>(keys.inbox, (list) =>
        list?.map((i) => (i.readAt || (id && i.id !== id) ? i : { ...i, readAt })),
      );
    },
  });
}

export const useInboxSettings = () =>
  useQuery({ queryKey: keys.inboxSettings, queryFn: () => backend.inbox.settings(), enabled: useIsMember() });

export function useSaveInboxSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: InboxSettings) => backend.inbox.saveSettings(settings),
    onMutate: (settings) => {
      const before = client.getQueryData<InboxSettings>(keys.inboxSettings);
      client.setQueryData(keys.inboxSettings, settings);
      return { before, still: sameAccount() };
    },
    onError: (_error, _settings, context) => {
      if (context?.still()) client.setQueryData(keys.inboxSettings, context.before);
    },
    onSettled: () => void client.invalidateQueries({ queryKey: keys.inbox }),
  });
}
