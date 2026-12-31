import { onlineManager, useMutation, type UseMutationOptions, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import type { Outing } from '@/lib/domain';
import { backend } from '@/services';
import { isAppError, messageOf } from '@/services/errors';
import { settle, show } from '@/services/optimistic';
import { keys, queryClient } from '@/services/query';

const NONE: readonly Outing[] = [];
const byDay = (a: Outing, b: Outing) => a.day.localeCompare(b.day) || a.startsAt.localeCompare(b.startsAt);
const place = (all: readonly Outing[], outing: Outing) =>
  [...all.filter((o) => o.id !== outing.id), outing].sort(byDay);

/**
 * Dernière version de chaque sortie que la source n'a pas encore confirmée. Elle passe devant toute lecture : une réponse partie
 * avant le dernier geste l'effacerait de l'écran, et le geste suivant repartirait de l'ancienne.
 */
const inHand = new Map<string, Outing>();
const withHand = (all: readonly Outing[] = NONE) => [...inHand.values()].reduce(place, all);
/** Confirmée ou refusée, cette version n'est plus à garder, sauf si un geste plus récent l'a déjà remplacée. */
const letGo = (outing: Outing) => {
  if (inHand.get(outing.id) === outing) inHand.delete(outing.id);
};

/** Envois retardés : trois appuis sur « plus tard » n'en font qu'un. */
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const PAUSE = 500;
const cancelTimer = (id: string) => {
  clearTimeout(timers.get(id));
  return timers.delete(id);
};

/** Une autre personne prend le téléphone : ce que la précédente avait en main ne la suit pas. */
export function dropUnsentOutings() {
  [...timers.keys()].forEach(cancelTimer);
  inHand.clear();
}

export const useOutings = () =>
  useQuery({
    queryKey: keys.outings,
    // Ce qui est en main s'ajoute à la réponse, une fois qu'elle est là : elle a pu mettre plusieurs secondes à venir.
    queryFn: async () => withHand(await backend.outings.list()),
  });

const saving: UseMutationOptions<void, Error, Outing, () => void> = {
  mutationKey: keys.outings,
  scope: { id: 'outings' },
  mutationFn: (outing) => backend.outings.save(outing),
  onMutate: (outing) => {
    if (!inHand.has(outing.id)) inHand.set(outing.id, outing);
    return show<readonly Outing[]>(keys.outings, withHand, NONE);
  },
  onSuccess: (_result, outing) => letGo(outing),
  onError: (error, outing, undo) => {
    // Sans réseau, rien n'est refusé : la sortie reste en main et repart à son retour.
    if (isAppError(error, 'network')) return;
    letGo(outing);
    undo?.();
    queryClient.setQueryData<readonly Outing[]>(keys.outings, withHand);
  },
  onSettled: () => settle(keys.outings),
  meta: { refusal: (error, t) => (isAppError(error, 'network') ? t.errors.outingWaits : messageOf(error, t)) },
};
export const useSaveOuting = () => useMutation(saving);

/** Le réseau revient : ce qui attendait part, sauf ce que la personne est en train de régler. */
onlineManager.subscribe((online) => {
  if (!online) return;
  for (const [id, outing] of inHand)
    if (!timers.has(id))
      void queryClient
        .getMutationCache()
        .build(queryClient, saving)
        .execute(outing)
        .catch(() => undefined);
});

export const useRemoveOuting = () =>
  useMutation({
    mutationKey: keys.outings,
    scope: { id: 'outings' },
    mutationFn: (id: string) => backend.outings.remove(id),
    onMutate: (id) => {
      cancelTimer(id);
      inHand.delete(id);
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
    if (!cancelTimer(id)) return;
    const late = inHand.get(id);
    if (late) mutate(late);
  }, [id, mutate]);

  const change = useCallback(
    (patch: Partial<Outing> | ((outing: Outing) => Partial<Outing>)) => {
      const current =
        inHand.get(id) ?? queryClient.getQueryData<readonly Outing[]>(keys.outings)?.find((o) => o.id === id);
      if (!current) return;
      inHand.set(id, {
        ...current,
        ...(typeof patch === 'function' ? patch(current) : patch),
        updatedAt: new Date().toISOString(),
      });
      queryClient.setQueryData<readonly Outing[]>(keys.outings, withHand);
      cancelTimer(id);
      timers.set(id, setTimeout(flush, PAUSE));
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
