/**
 * Ménage quotidien : efface les enregistrements que plus aucune histoire n'utilise (envoi interrompu, compte supprimé,
 * histoire retirée par la modération). Supabase n'efface un fichier que par son API de stockage, jamais par une requête SQL.
 *
 *   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node tools/backend/clean.mjs
 *
 * La clé secrète ouvre toute la base : elle vit dans les secrets de GitHub ou sur votre poste, jamais dans l'application.
 */
import { pathToFileURL } from 'node:url';

import { createClient } from '@supabase/supabase-js';

export async function clean(admin) {
  let removed = 0;
  for (;;) {
    const { data: paths, error } = await admin.rpc('orphan_recordings', { p_limit: 100 });
    if (error) throw error;
    if (!paths.length) return removed;
    const { data: gone, error: refused } = await admin.storage.from('stories').remove(paths);
    if (refused) throw refused;
    // Rien n'est parti : on s'arrête, plutôt que de tourner sans fin sur les mêmes fichiers.
    if (!gone?.length) throw new Error(`${paths.length} enregistrements impossibles à effacer`);
    removed += gone.length;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error('SUPABASE_URL et SUPABASE_SECRET_KEY sont nécessaires.');
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  console.log(`${await clean(admin)} enregistrements effacés`);
}
