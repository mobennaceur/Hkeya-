/** Écrit la migration des référentiels (thèmes, régions) à partir des traductions de l'application. */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (code) => readFileSync(new URL(`src/i18n/messages/${code}.ts`, root), 'utf8');
/** Extrait un dictionnaire plat « clé: 'valeur' » d'un fichier de traduction. */
const block = (text, name) =>
  Object.fromEntries(
    [
      ...text
        .slice(text.indexOf(`\n  ${name}: {`))
        .split('\n  }')[0]
        .matchAll(/^\s{4}(\w+): '([^']*)'/gm),
    ].map((m) => [m[1], m[2]]),
  );

const [fr, ar, tn] = ['fr', 'ar', 'tn'].map(read);
const quote = (s) => `'${s.replaceAll("'", "''")}'`;
const table = (name, ...sources) => {
  const dictionaries = sources.map((s) => block(s, name));
  const rows = Object.keys(dictionaries[0]).map(
    (code) => `  (${quote(code)}, ${quote([...new Set(dictionaries.map((d) => d[code]).filter(Boolean))].join(' '))})`,
  );
  return `insert into public.${name} (code, names) values\n${rows.join(',\n')}\non conflict (code) do update set names = excluded.names;\n`;
};

const sql = `-- Référentiels, générés par « node tools/backend/reference.mjs » à partir de src/i18n/messages. Ne pas modifier à la main.\n\n${table('themes', fr, ar, tn)}\n${table('regions', fr, ar)}`;
const target = new URL('supabase/migrations/20261224090500_reference.sql', root);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== sql)
    throw new Error('Référentiels SQL en retard sur les traductions : relancer node tools/backend/reference.mjs');
} else writeFileSync(target, sql);
