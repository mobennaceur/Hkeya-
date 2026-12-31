/** Outils des essais dans un vrai navigateur : sert la version web exportée et pilote le Chrome installé sur la machine. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';

const DIST = fileURLToPath(new URL(`../../${process.env.HKEYA_DIST ?? 'dist'}/`, import.meta.url));
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

function send(res, file, status = 200) {
  res.writeHead(status, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'content-length': statSync(file).size,
  });
  createReadStream(file).pipe(res);
}
const listen = async (server, port = 0) => {
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
};
const stop = (server) => {
  server.close();
  server.closeAllConnections();
};

/** Serveur de fichiers minimal : toute adresse inconnue ouvre l'application. */
export async function serveDist() {
  if (!existsSync(join(DIST, 'index.html')))
    throw new Error('Version web absente : lancer d’abord « npm run export:web ».');
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
    send(res, file);
  });
  return { url: await listen(server), close: () => stop(server) };
}

/**
 * Comme GitHub Pages : un sous-dossier, et une page 404 pour toute adresse qui n'est pas un fichier.
 * `altered` change ce qui part, `asked` retient ce qui est demandé. `tls` : une clé et un certificat, pour répondre en https.
 */
export async function servePages(base = process.env.HKEYA_BASE_URL ?? '/Hkeya-', port = 0, tls = undefined) {
  const dir = fileURLToPath(new URL('../../dist-pages/', import.meta.url));
  if (!existsSync(join(dir, 'sw.js')))
    throw new Error('Version installable absente : lancer d’abord « npm run export:pages ».');
  const altered = new Map();
  const asked = [];
  const answer = (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === base) return res.writeHead(301, { location: `${base}/` }).end();
    const name = normalize(path.slice(base.length + 1) || 'index.html');
    asked.push(name);
    // `null` : un fichier qui ne vient plus, comme sur un réseau coupé.
    if (altered.has(name) && altered.get(name) === null) return req.socket.destroy();
    if (altered.has(name)) return res.writeHead(200, { 'content-type': TYPES[extname(name)] }).end(altered.get(name));
    const file = join(dir, name);
    const found =
      path.startsWith(`${base}/`) && file.startsWith(dir) && existsSync(file) && !statSync(file).isDirectory();
    send(res, found ? file : join(dir, '404.html'), found ? 200 : 404);
  };
  const server = tls ? createSecureServer(tls, answer) : createServer(answer);
  return { url: `${await listen(server, port)}${base}`, dir, altered, asked, server, close: () => stop(server) };
}

export const launch = () =>
  chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });

const pad = (n) => String(n).padStart(2, '0');
/** « 2027-01-02 », à tant de jours d'aujourd'hui, dans le fuseau de la page. */
export const day = (offset) => {
  const date = new Date(Date.now() + offset * 86_400_000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const visit = (id, placeId, minutes, label = '') => ({ id, placeId, label, minutes });

/** Ce que la personne a écrit de sa main. Une interface arabe avec des mots français dedans : c'est courant, et c'est ce que les essais montrent. */
const HAND = {
  fr: { lunch: 'Déjeuner', water: 'De l’eau', hat: 'Chapeau', note: 'Rendez-vous à 8 h 45 devant la pharmacie.' },
  ar: { lunch: 'الغداء', water: 'ماء', hat: 'قبّعة', note: 'الموعد 8:45 أمام الصيدليّة.' },
};

/** Un appareil qui a déjà servi : deux sorties à venir, une passée, trois visites, trois lieux gardés, une proposition. */
export const OUTING = '11111111-1111-4111-8111-111111111111';
const used = (hand) => {
  const now = new Date().toISOString();
  const outing = (id, over) => ({ id, title: '', startsAt: '09:00', from: 'tunis', people: [], pack: [], note: '', updatedAt: now, ...over }); // prettier-ignore
  return {
    version: 2,
    session: null,
    recovering: null,
    users: [],
    spaces: {
      guest: {
        saved: ['djerba', 'el-jem', 'chott-el-jerid'],
        visits: [
          { placeId: 'sidi-bou-said', day: day(-20), note: 'Le bambalouni du port, à refaire.' },
          { placeId: 'kairouan', day: day(-60), note: '' },
          { placeId: 'bizerte', day: day(-200), note: '' },
        ],
        outings: [
          outing(OUTING, {
            day: day(1),
            stops: [visit('a', 'zaghouan', 180), visit('b', null, 60, hand.lunch), visit('c', 'takrouna', 90)],
            people: ['Leïla', 'Youssef', 'مريم'],
            pack: [
              { id: 'p1', text: hand.water, done: true },
              { id: 'p2', text: hand.hat, done: false },
            ],
            note: hand.note,
          }),
          outing('22222222-2222-4222-8222-222222222222', {
            title: 'Djerba en famille, trois jours',
            day: day(24),
            startsAt: '07:00',
            stops: [visit('d', 'djerba', 360)],
          }),
          outing('33333333-3333-4333-8333-333333333333', { day: day(-3), stops: [visit('e', 'el-jem', 120)] }),
        ],
        suggestions: [
          {
            id: 's1',
            name: 'Plage de Rimel',
            region: 'bizerte',
            kind: 'sea',
            text: 'Longue plage calme avec des dunes et une épave.',
            status: 'received',
            createdAt: now,
          },
        ],
      },
    },
  };
};

/** Ouvre un appareil neuf, ou un appareil qui a déjà servi (`full`, `written` pour la langue de la main). Les erreurs de la console s'accumulent dans `errors`. */
export async function device(browser, url, options = {}) {
  const { width = 390, height = 844, full = false, written = 'fr', here = null, density = 1, ...wanted } = options;
  const preferences = { locale: 'fr', appearance: 'light', textScale: 'normal', onboarded: true, installLater: true, ...wanted }; // prettier-ignore
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: density,
    reducedMotion: 'reduce',
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Africa/Tunis',
    permissions: ['clipboard-read', 'clipboard-write', ...(here ? ['geolocation'] : [])],
    ...(here ? { geolocation: here } : null),
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(
    (entries) => entries.forEach(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value)),
    [
      ['hkeya.preferences', JSON.stringify({ state: preferences, version: 2 })],
      ...(full ? [['hkeya.local.v2', JSON.stringify(used(HAND[written]))]] : []),
    ],
  );
  const open = async (path) => {
    await page.goto(url + path);
    await page.locator('#root [role], #root [dir]').first().waitFor();
  };
  return { page, context, errors, open, close: () => context.close() };
}
