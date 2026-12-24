import { createDemoBackend } from './demo';
import type { Backend } from './ports';
import { createSupabaseBackend } from './supabase';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const wanted = process.env.EXPO_PUBLIC_DATA_SOURCE;

/** Un seul endroit décide d'où viennent les données. L'écran Paramètres > Données affiche ce choix. */
function pick(): Backend {
  if (wanted === 'supabase' || (wanted !== 'demo' && url && key)) {
    if (!url || !key)
      throw new Error(
        'EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY sont nécessaires pour la source « supabase ».',
      );
    return createSupabaseBackend(url, key);
  }
  return createDemoBackend();
}

export const backend: Backend = pick();
/** Rien ne part de l'appareil : chaque écran où cela change quelque chose le dit. */
export const isDemo = backend.kind === 'demo';
export type * from './ports';
