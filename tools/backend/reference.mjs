/** Écrit la migration des lieux à partir du catalogue de l'application, pour que les deux listes ne divergent jamais. */
import { readFileSync, writeFileSync } from 'node:fs';

import { PLACES } from '../../src/content/places.ts';

const root = new URL('../../', import.meta.url);
const quote = (s) => `'${s.replaceAll("'", "''")}'`;
const rows = PLACES.map(({ id, region, fr }) => `  (${quote(id)}, ${quote(region)}, ${quote(fr.name)})`);
const sql = `-- Lieux, générés par « node tools/backend/reference.mjs » à partir de src/content/places.ts. Ne pas modifier à la main.

insert into public.places (id, region, name) values
${rows.join(',\n')}
on conflict (id) do update set region = excluded.region, name = excluded.name;
`;
const target = new URL('supabase/migrations/20261231090300_places.sql', root);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== sql)
    throw new Error('Liste SQL en retard sur le catalogue : relancer node tools/backend/reference.mjs');
} else writeFileSync(target, sql);
