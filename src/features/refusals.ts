import { toast } from '@/design-system/components/toast';
import { usePreferences } from '@/features/preferences/store';
import { i18nFor } from '@/i18n';
import type { Messages } from '@/i18n/messages/fr';
import { messageOf } from '@/services/errors';
import { onRefusal } from '@/services/query';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      /** Phrase propre à cette écriture, quand la phrase habituelle ne dit pas l'essentiel. */
      refusal?: (error: unknown, t: Messages) => string;
      /** Vrai si la personne n'a rien demandé : un échec sans conséquence pour elle ne s'annonce pas. */
      quiet?: (input: unknown) => boolean;
    };
  }
}

/**
 * Toute écriture refusée s'explique, d'un seul endroit, même si l'écran qui l'a demandée s'est refermé entre-temps :
 * sinon la personne croit avoir gardé, bloqué ou publié.
 */
export const explainRefusals = () =>
  onRefusal((error, meta, input) => {
    if (meta?.quiet?.(input)) return;
    const { t } = i18nFor(usePreferences.getState().locale);
    toast((meta?.refusal ?? messageOf)(error, t), 'alert');
  });
