import { useMutation, useQuery } from '@tanstack/react-query';

import type { Suggestion, SuggestionInput } from '@/lib/domain';
import { backend } from '@/services';
import { settle, show } from '@/services/optimistic';
import { keys } from '@/services/query';

export const useSuggestions = () => useQuery({ queryKey: keys.suggestions, queryFn: () => backend.suggestions.mine() });

/** L'identifiant vient de l'écran : un envoi refait après une coupure ne crée pas de doublon. */
export const useSendSuggestion = () =>
  useMutation({
    mutationKey: keys.suggestions,
    scope: { id: 'suggestions' },
    mutationFn: ({ id, input }: { id: string; input: SuggestionInput }) => backend.suggestions.send(id, input),
    onSettled: () => settle(keys.suggestions),
  });

export const useWithdrawSuggestion = () =>
  useMutation({
    mutationKey: keys.suggestions,
    scope: { id: 'suggestions' },
    mutationFn: (id: string) => backend.suggestions.withdraw(id),
    onMutate: (id) => show<readonly Suggestion[]>(keys.suggestions, (all) => all.filter((s) => s.id !== id), []),
    onError: (_error, _id, undo) => undo?.(),
    onSettled: () => settle(keys.suggestions),
  });
