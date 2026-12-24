import { usePreferences } from '@/features/preferences/store';
import { useClock } from '@/lib/useClock';

import { ago } from './format';

/** « À l'instant », « hier » : ce texte vieillit avec l'écran, même laissé ouvert jusqu'au lendemain. */
export function useAgo(iso: string): string {
  const locale = usePreferences((s) => s.locale);
  return useClock(() => ago(iso, locale));
}
