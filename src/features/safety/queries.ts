import { useMutation, useQueryClient } from '@tanstack/react-query';

import { backend, type ReportInput } from '@/services';
import { keys } from '@/services/query';

/** `done` part avant la remise à jour des listes, qui peut faire disparaître l'écran. */
export function useReport(done: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ReportInput) => backend.safety.report(input),
    onSuccess: () => {
      done();
      // Une histoire signalée disparaît des listes de la personne qui la signale.
      void client.invalidateQueries({ queryKey: keys.stories });
    },
  });
}
