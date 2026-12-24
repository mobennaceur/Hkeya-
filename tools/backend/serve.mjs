/**
 * Sert le backend local en HTTP : node tools/backend/serve.mjs 54321 [--confirm]
 * L'application s'y branche comme à un projet Supabase. Les e-mails arrivent sur http://127.0.0.1:54321/inbox.
 */
import { serve } from 'tinbase/node';

import { startBackend } from './server.mjs';

const port = Number(process.argv[2] ?? 54321);
const url = `http://127.0.0.1:${port}`;
const backend = await startBackend({ url, confirmEmails: process.argv.includes('--confirm') });
await serve(backend, { port });
// La clé secrète ne sert qu'aux essais, sur ce serveur jetable : elle vieillit un compte que l'horloge ferait attendre un jour.
console.log(JSON.stringify({ url, key: backend.anonKey, secret: backend.serviceRoleKey }));
