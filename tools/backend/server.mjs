/** Serveur Supabase local, sans Docker : vrai moteur Postgres (PGlite), vraies règles RLS, comptes et stockage. */
import { readdirSync, readFileSync } from 'node:fs';

import { createBackend } from 'tinbase';

const folder = new URL('../../supabase/migrations/', import.meta.url);

/**
 * tinbase ouvre d'office le stockage aux comptes connectés, par deux règles de confort. Un vrai projet Supabase ne les a pas :
 * on les retire avant nos migrations, sinon les essais d'intrusion passeraient à côté des vraies règles.
 */
const likeHosted = {
  name: '00000000000000_like_hosted',
  sql: `drop policy if exists tinbase_authenticated_all on storage.objects;
        drop policy if exists tinbase_public_read on storage.objects;`,
};

export const migrations = () => [
  likeHosted,
  ...readdirSync(folder)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => ({ name: f.replace('.sql', ''), sql: readFileSync(new URL(f, folder), 'utf8') })),
];

const often = { limit: 10_000, windowMs: 60_000 };

export const startBackend = ({ confirmEmails = false, url = 'http://localhost' } = {}) =>
  createBackend({
    migrations: migrations(),
    apiExternalUrl: url,
    siteUrl: 'hkeya://auth/callback',
    uriAllowList: ['hkeya://auth/callback', 'hkeya://auth/recovery'],
    enforceRedirectAllowList: true,
    authSettings: { autoconfirm: !confirmEmails, minPasswordLength: 8 },
    // Les tests ouvrent des dizaines de sessions à la suite ; en production, Supabase garde ses propres limites.
    authRateLimits: { token: often, signup: often, recover: often, otp: often, verify: often },
  });
