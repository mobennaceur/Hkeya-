import type { QueryKey } from '@tanstack/react-query';

import { queryClient } from './query';

/**
 * Change ce que l'écran montre avant la réponse. Rend de quoi revenir en arrière si la source refuse.
 * Une lecture partie avant le geste s'arrête : sa réponse, plus ancienne, effacerait ce qu'on vient de faire.
 */
export async function show<T>(key: QueryKey, change: (current: T) => T, empty: T): Promise<() => void> {
  await queryClient.cancelQueries({ queryKey: key });
  const before = queryClient.getQueryData<T>(key);
  queryClient.setQueryData<T>(key, change(before ?? empty));
  return () => queryClient.setQueryData(key, before);
}

/** Relit la source quand la dernière écriture en attente est passée, pas avant : la réponse serait déjà vieille. */
export const settle = (key: QueryKey) =>
  queryClient.isMutating({ mutationKey: key }) <= 1 ? queryClient.invalidateQueries({ queryKey: key }) : undefined;
