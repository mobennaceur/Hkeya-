/** Outils des essais dans un vrai navigateur : sert la version web exportée et pilote le Chrome installé sur la machine. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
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
};

/** Serveur de fichiers minimal, avec lecture par morceaux : le navigateur en a besoin pour avancer dans un MP3. */
export async function serveDist() {
  if (!existsSync(join(DIST, 'index.html')))
    throw new Error('Version web absente : lancer d’abord « npm run export:web ».');
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
    const { size } = statSync(file);
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Number(range[2]) : size - 1;
    res.writeHead(range ? 206 : 200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'content-length': end - start + 1,
      'accept-ranges': 'bytes',
      ...(range ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}),
    });
    createReadStream(file, { start, end }).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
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
