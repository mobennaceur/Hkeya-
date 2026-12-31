import { createDemoBackend } from './demo';
import type { Backend } from './ports';
import type { createSupabaseBackend } from './supabase';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const wanted = process.env.EXPO_PUBLIC_DATA_SOURCE;

/** Un seul endroit décide d'où viennent les données. L'écran Réglages, rubrique Données, affiche ce choix. */
function pick(): Backend {
  if (wanted === 'supabase' || (wanted !== 'demo' && url && key)) {
    if (!url || !key)
      throw new Error(
        'EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY sont nécessaires pour la source « supabase ».',
      );
    // Chargé ici et pas en tête : ces variables sont fixées à la construction, une démonstration n'embarque donc pas la bibliothèque.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const server = require('./supabase') as { createSupabaseBackend: typeof createSupabaseBackend };
    return server.createSupabaseBackend(url, key);
  }
  return createDemoBackend();
}

export const backend: Backend = pick();
/** Rien ne part de l'appareil : chaque écran où cela change quelque chose le dit. */
export const isDemo = backend.kind === 'demo';
export type * from './ports';
