import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { Visit } from '@/lib/domain';
import { backend } from '@/services';
import { settle, show } from '@/services/optimistic';
import { keys } from '@/services/query';

const NO_IDS: readonly string[] = [];
const NO_VISITS: readonly Visit[] = [];

export const useSaved = () => useQuery({ queryKey: keys.saved, queryFn: () => backend.notebook.saved() });
export const useIsSaved = (placeId: string) => (useSaved().data ?? NO_IDS).includes(placeId);

export const useSetSaved = () =>
  useMutation({
    mutationKey: keys.saved,
    scope: { id: 'saved' },
    mutationFn: ({ placeId, on }: { placeId: string; on: boolean }) => backend.notebook.setSaved(placeId, on),
    onMutate: ({ placeId, on }) =>
      show<readonly string[]>(
        keys.saved,
        (ids) => (on ? [placeId, ...ids.filter((id) => id !== placeId)] : ids.filter((id) => id !== placeId)),
        NO_IDS,
      ),
    onError: (_error, _input, undo) => undo?.(),
    onSettled: () => settle(keys.saved),
  });

export const useVisits = () => useQuery({ queryKey: keys.visits, queryFn: () => backend.notebook.visits() });
export const useVisitOf = (placeId: string) => useVisits().data?.find((visit) => visit.placeId === placeId);

/** Lieux déjà visités, pour ne pas les reproposer. */
export function useVisitedIds(): ReadonlySet<string> {
  const { data } = useVisits();
  return useMemo(() => new Set((data ?? NO_VISITS).map((visit) => visit.placeId)), [data]);
}

export const useSaveVisit = () =>
  useMutation({
    mutationKey: keys.visits,
    scope: { id: 'visits' },
    mutationFn: (visit: Visit) => backend.notebook.saveVisit(visit),
    onMutate: (visit) =>
      show<readonly Visit[]>(
        keys.visits,
        (all) => [visit, ...all.filter((v) => v.placeId !== visit.placeId)].sort((a, b) => b.day.localeCompare(a.day)),
        NO_VISITS,
      ),
    onError: (_error, _input, undo) => undo?.(),
    onSettled: () => settle(keys.visits),
  });

export const useRemoveVisit = () =>
  useMutation({
    mutationKey: keys.visits,
    scope: { id: 'visits' },
    mutationFn: (placeId: string) => backend.notebook.removeVisit(placeId),
    onMutate: (placeId) =>
      show<readonly Visit[]>(keys.visits, (all) => all.filter((v) => v.placeId !== placeId), NO_VISITS),
    onError: (_error, _input, undo) => undo?.(),
    onSettled: () => settle(keys.visits),
  });
