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
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

/** Envoie un fichier, entier ou par morceaux : le navigateur en a besoin pour avancer dans un MP3. */
function send(req, res, file, status = 200) {
  const { size } = statSync(file);
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Number(range[2]) : size - 1;
  res.writeHead(range ? 206 : status, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'content-length': end - start + 1,
    'accept-ranges': 'bytes',
    ...(range ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}),
  });
  createReadStream(file, { start, end }).pipe(res);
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
    send(req, res, file);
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
    send(req, res, found ? file : join(dir, '404.html'), found ? 200 : 404);
  };
  const server = tls ? createSecureServer(tls, answer) : createServer(answer);
  return { url: `${await listen(server, port)}${base}`, dir, altered, asked, server, close: () => stop(server) };
}

/** Chrome réel : lui seul lit le MP3 et l'AAC. Son micro est remplacé par un bip continu. */
export const launch = () =>
  chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

const PREFERENCES = 'hkeya.preferences';

/** Ouvre un appareil neuf. Les erreurs de la console s'accumulent dans `errors`. */
export async function device(
  browser,
  url,
  { locale = 'fr', appearance = 'light', textScale = 'normal', width = 390, height = 844, onboarded = true } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    locale: 'fr-FR',
    permissions: ['microphone'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(
    ([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value),
    [PREFERENCES, JSON.stringify({ state: { locale, appearance, textScale, onboarded }, version: 1 })],
  );
  const open = async (path) => {
    await page.goto(url + path);
    await page.locator('#root [role], #root [dir]').first().waitFor();
  };
  return { page, errors, open, close: () => context.close() };
}
