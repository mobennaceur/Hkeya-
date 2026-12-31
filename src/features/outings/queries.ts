import { useMutation, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import type { Outing } from '@/lib/domain';
import { backend } from '@/services';
import { settle, show } from '@/services/optimistic';
import { keys, queryClient } from '@/services/query';

const NONE: readonly Outing[] = [];
const byDay = (a: Outing, b: Outing) => a.day.localeCompare(b.day) || a.startsAt.localeCompare(b.startsAt);
const place = (all: readonly Outing[], outing: Outing) =>
  [...all.filter((o) => o.id !== outing.id), outing].sort(byDay);

/** Réglages pas encore envoyés : trois appuis sur « plus tard » ne font qu'un envoi. */
const waiting = new Map<string, { outing: Outing; timer: ReturnType<typeof setTimeout> }>();
const PAUSE = 500;

export const useOutings = () =>
  useQuery({
    queryKey: keys.outings,
    // Une relecture n'efface pas un réglage encore dans la main de la personne.
    queryFn: async () => [...waiting.values()].reduce((all, { outing }) => place(all, outing), await backend.outings.list()),
  }); // prettier-ignore

export function useSaveOuting() {
  return useMutation({
    mutationKey: keys.outings,
    scope: { id: 'outings' },
    mutationFn: (outing: Outing) => backend.outings.save(outing),
    onMutate: (outing) => show<readonly Outing[]>(keys.outings, (all) => place(all, outing), NONE),
    onError: (_error, _outing, undo) => undo?.(),
    onSettled: () => settle(keys.outings),
  });
}

export const useRemoveOuting = () =>
  useMutation({
    mutationKey: keys.outings,
    scope: { id: 'outings' },
    mutationFn: (id: string) => backend.outings.remove(id),
    onMutate: (id) => {
      const late = waiting.get(id);
      if (late) clearTimeout(late.timer);
      waiting.delete(id);
      return show<readonly Outing[]>(keys.outings, (all) => all.filter((o) => o.id !== id), NONE);
    },
    onError: (_error, _id, undo) => undo?.(),
    onSettled: () => settle(keys.outings),
  });

/** Une sortie qu'on règle : l'écran suit le doigt, l'enregistrement suit une demi-seconde après le dernier geste. */
export function useOuting(id: string) {
  const { data, isPending, error, refetch } = useOutings();
  const { mutate } = useSaveOuting();
  const outing = data?.find((o) => o.id === id);

  const flush = useCallback(() => {
    const late = waiting.get(id);
    if (!late) return;
    clearTimeout(late.timer);
    waiting.delete(id);
    mutate(late.outing);
  }, [id, mutate]);

  const change = useCallback(
    (patch: Partial<Outing> | ((outing: Outing) => Partial<Outing>)) => {
      const current = queryClient.getQueryData<readonly Outing[]>(keys.outings)?.find((o) => o.id === id);
      if (!current) return;
      const next: Outing = {
        ...current,
        ...(typeof patch === 'function' ? patch(current) : patch),
        updatedAt: new Date().toISOString(),
      };
      queryClient.setQueryData<readonly Outing[]>(keys.outings, (all = NONE) => place(all, next));
      const late = waiting.get(id);
      if (late) clearTimeout(late.timer);
      waiting.set(id, { outing: next, timer: setTimeout(flush, PAUSE) });
    },
    [flush, id],
  );

  // Écran quitté ou application mise de côté : on n'attend pas la fin de la pause.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state !== 'active' && flush());
    return () => {
      subscription.remove();
      flush();
    };
  }, [flush]);

  return { outing, change, isPending, error, refetch };
}
