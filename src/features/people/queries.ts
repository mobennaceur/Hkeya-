import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { sameAccount, useIsMember } from '@/features/auth/session';
import { useMark } from '@/features/library/progress';
import { backend, type ProfilePatch } from '@/services';
import { keys } from '@/services/query';

export const useMe = () =>
  useQuery({ queryKey: keys.profile, queryFn: () => backend.people.me(), enabled: useIsMember() });

export const useTeller = (id: string) =>
  useQuery({ queryKey: keys.teller(id), queryFn: () => backend.people.teller(id), refetchOnMount: 'always' });

export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => backend.people.updateMe(patch),
    onMutate: sameAccount,
    onSuccess: (me, _patch, still) => {
      if (!still()) return;
      client.setQueryData(keys.profile, me);
      void client.invalidateQueries({ queryKey: keys.mine });
      void client.invalidateQueries({ queryKey: keys.stories });
    },
  });
}

export const useFollowingIds = () =>
  useQuery({ queryKey: keys.following, queryFn: () => backend.people.followingIds(), enabled: useIsMember() }).data ??
  [];

export const useFollowing = () =>
  useQuery({ queryKey: keys.followed, queryFn: () => backend.people.following(), enabled: useIsMember() });

export function useSetFollowing() {
  const client = useQueryClient();
  return useMark(
    keys.following,
    (id, on) => backend.people.setFollowing(id, on),
    () => {
      void client.invalidateQueries({ queryKey: keys.followed });
      void client.invalidateQueries({ queryKey: keys.tellers });
    },
  );
}

export const useBlocked = () =>
  useQuery({ queryKey: keys.blocked, queryFn: () => backend.people.blocked(), enabled: useIsMember() });

/** `done` part avant la remise à jour des listes, qui peut faire disparaître l'écran, et sans attendre qu'elle finisse. */
export function useSetBlocked(done: (id: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => backend.people.setBlocked(id, on),
    onSuccess: (_done, { id }) => {
      done(id);
      for (const queryKey of [keys.me, keys.stories, keys.tellers]) void client.invalidateQueries({ queryKey });
    },
  });
}
