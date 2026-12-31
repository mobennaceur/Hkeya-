import { useMutation, useQuery } from '@tanstack/react-query';

import type { Me } from '@/lib/domain';
import { backend } from '@/services';
import { keys, queryClient } from '@/services/query';

import { useIsMember } from './session';

/** La personne connectée. Rien à demander sans compte. */
export function useMe() {
  const member = useIsMember();
  return useQuery({ queryKey: keys.profile, queryFn: () => backend.people.me(), enabled: member });
}

export const useRename = () =>
  useMutation({
    mutationFn: (name: string) => backend.people.rename(name),
    onSuccess: (_done, name) => queryClient.setQueryData<Me | null>(keys.profile, (me) => (me ? { ...me, name } : me)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.profile }),
  });
