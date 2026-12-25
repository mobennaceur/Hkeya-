/**
 * La version que l'on installe depuis Safari ou Chrome, servie comme GitHub Pages la sert.
 *
 *   npm run export:pages && npm run test:pages
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import { launch, servePages } from './navigateur.mjs';

/** Les voix, telles que le serveur d'essai les nomme. */
const voiceFiles = (dir) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((name) => name.endsWith('.mp3'));

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const PREFERENCES = JSON.stringify({ state: { locale: 'fr', onboarded: true }, version: 1 });

let server, browser;
before(async () => {
  server = await servePages();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

/** Un téléphone neuf. `onboarded` : la présentation a déjà été vue. */
async function phone({ onboarded = true, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', ...options });
  if (onboarded)
    await context.addInitScript(
      (value) => localStorage.getItem('hkeya.preferences') ?? localStorage.setItem('hkeya.preferences', value),
      PREFERENCES,
    );
  // Voix gardées par la version la plus récente.
  await context.addInitScript(() => {
    window.voices = async () => {
      const names = (await caches.keys()).filter((name) => name.startsWith('hkeya-'));
      if (names.length !== 1) return 0;
      return (await (await caches.open(names[0])).keys()).filter((r) => r.url.endsWith('.mp3')).length;
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { context, page, errors, close: () => context.close() };
}
/** La première visite range toute l'application sur le téléphone, puis les voix une à une. */
const kept = (page, count = 12) =>
  page.evaluate(async (wanted) => {
    await navigator.serviceWorker.ready;
    for (let tries = 0; (await window.voices()) < wanted; tries++) {
      if (tries > 400) throw new Error(`il manque des voix : ${await window.voices()} sur ${wanted}`);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }, count);
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
/** Couleur de la bande derrière l'heure, sur un téléphone. */
const band = (page) => page.locator('meta[name=theme-color]').getAttribute('content');

/** Met en ligne une nouvelle version d'un fichier. */
const release = (name) =>
  server.altered.set(
    name,
    readFileSync(join(server.dir, name), 'utf8').replace(/hkeya-1\.\d+\.\d+-\w+/, 'hkeya-suivante'),
  );
/** Ce que devient la prochaine version reçue : « redundant » si elle est écartée, « activated » si elle prend la place. */
const outcome = (page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const next =
      registration.installing ??
      (await new Promise((resolve) =>
        registration.addEventListener('updatefound', () => resolve(registration.installing), { once: true }),
      ));
    while (!['redundant', 'activated'].includes(next.state))
      await new Promise((resolve) => next.addEventListener('statechange', resolve, { once: true }));
    return next.state;
  });

describe('version installable', () => {
  it('s’ouvre dans son sous-dossier, à la bonne adresse, et une adresse profonde se recharge', async () => {
    const { page, errors, close } = await phone();
    await page.goto(`${server.url}/story/demo-elyssa`);
    await page.getByRole('heading', { name: 'La peau de bœuf' }).waitFor();
    // La page 404 a servi l'application : c'est ainsi que GitHub Pages répond à une adresse profonde.
    assert.deepEqual(errors.splice(0), [
      'Failed to load resource: the server responded with a status of 404 (Not Found)',
    ]);
    await button(page, 'Retour').click();
    await page.getByRole('tab', { name: 'Explorer' }).click();
    await page.waitForURL(`${server.url}/explore`);
    assert.equal(await page.locator('#splash').count(), 0);
    assert.equal(await band(page), '#F8F5EF');
    assert.deepEqual(errors, []);
    await close();
  });

  it('répond à tout ce que Chrome exige pour proposer l’installation', async () => {
    const { context, page, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    const devtools = await context.newCDPSession(page);
    const { installabilityErrors: obstacles } = await devtools.send('Page.getInstallabilityErrors');
    // Un navigateur piloté est toujours en navigation privée : c'est le seul obstacle admis.
    assert.deepEqual(
      obstacles.map((o) => o.errorId).filter((id) => id !== 'in-incognito'),
      [],
    );
    const { data, errors } = await devtools.send('Page.getAppManifest');
    assert.deepEqual(errors, []);
    const manifest = JSON.parse(data);
    for (const { src, sizes } of manifest.icons) {
      const png = readFileSync(join(server.dir, src));
      assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
    }
    assert.ok(existsSync(join(server.dir, 'icone-180.png')));
    await close();
  });

  it('sans réseau après une première visite : elle s’ouvre, et une voix se lit en entier', async () => {
    const { context, page, errors, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    await context.setOffline(true);
    await page.goto(`${server.url}/story/demo-harissa`);
    await page.getByRole('heading', { name: 'Une poignée, c’est combien ?' }).waitFor();
    await button(page, 'Écouter').first().click();
    await button(page, /^Ouvrir le lecteur/).click();
    const position = () => page.getByRole('slider').getAttribute('aria-valuenow').then(Number);
    await page.getByRole('slider').waitFor();
    assert.equal(await band(page), '#173D52');
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 1200,
    );
    // Un saut loin dans l'histoire : le son se lit par morceaux, gardés eux aussi.
    await page.getByRole('slider').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 31_000,
    );
    assert.ok((await position()) < 45_000);
    await button(page, 'Fermer').click();
    await page.waitForURL(`${server.url}/story/demo-harissa`);
    assert.equal(await band(page), '#F8F5EF');
    assert.deepEqual(errors, []);
    await close();
  });

  it('un son demandé par morceaux est rendu par morceaux', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    await page.reload();
    const answers = await page.evaluate(async () => {
      const [cache] = await caches.keys();
      const voice = (await (await caches.open(cache)).keys()).map((r) => r.url).find((url) => url.endsWith('.mp3'));
      const ask = async (range) => {
        const r = await fetch(voice, { headers: range ? { range } : {} });
        return [r.status, (await r.arrayBuffer()).byteLength, r.headers.get('content-range')];
      };
      const [, size] = await ask();
      return {
        size,
        start: await ask('bytes=0-1'),
        middle: await ask('bytes=1000-'),
        end: await ask('bytes=-500'),
        far: await ask('bytes=99999999-'),
      };
    });
    const { size } = answers;
    assert.deepEqual(answers.start, [206, 2, `bytes 0-1/${size}`]);
    assert.deepEqual(answers.middle, [206, size - 1000, `bytes 1000-${size - 1}/${size}`]);
    assert.deepEqual(answers.end, [206, 500, `bytes ${size - 500}-${size - 1}/${size}`]);
    assert.deepEqual(answers.far, [416, 0, `bytes */${size}`]);
    await close();
  });

  it('une nouvelle version prend la place de l’ancienne quand on quitte l’application des yeux, jamais pendant une écoute', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    await page.reload();
    await button(page, 'Écouter').first().waitFor();
    const look = (state) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await page.evaluate(() => (window.sameVisit = true));
    server.asked.length = 0;
    release('sw.js');
    const changed = page.evaluate(
      () => new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true))),
    );
    await button(page, 'Écouter').first().click();
    await button(page, 'Mettre en pause').first().waitFor();
    // De retour dans l'application, elle demande s'il y a du nouveau. L'hébergeur rend encore la page d'avant : rien ne change.
    await look('visible');
    assert.equal(await outcome(page), 'redundant');
    assert.equal(await page.evaluate(() => caches.match('./', { cacheName: 'hkeya-suivante' })), undefined);
    release('index.html');
    await look('visible');
    assert.ok(await changed);
    await look('hidden');
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.sameVisit), true);

    await button(page, 'Mettre en pause').first().click();
    await Promise.all([page.waitForEvent('load'), look('hidden')]);
    assert.equal(await page.evaluate(() => window.sameVisit), undefined);
    assert.deepEqual(await page.evaluate(() => caches.keys()), ['hkeya-suivante']);
    // Ce qui n'a pas changé ne se télécharge pas une seconde fois : ni les voix, ni les écrans.
    await kept(page);
    assert.ok(server.asked.includes('sw.js') && server.asked.includes('index.html'));
    assert.deepEqual(
      server.asked.filter((name) => /[.-][0-9a-f]{32}\./.test(name)),
      [],
    );
    server.altered.clear();
    await close();
  });
});

describe('garder les voix', () => {
  it('coupé en route, le téléchargement reprend à l’ouverture suivante, et les paramètres disent où il en est', async () => {
    const lost = voiceFiles(server.dir).slice(0, 5);
    // La coupure : cinq voix ne répondent plus.
    lost.forEach((name) => server.altered.set(name, null));
    const { page, close } = await phone();
    await page.goto(`${server.url}/settings`);
    const row = page.getByText('Écoute sans réseau');
    await row.waitFor();
    await kept(page, 7);
    await page.getByText('7 voix sur 12', { exact: true }).waitFor();
    assert.equal(await page.getByText('Prête', { exact: true }).count(), 0);
    server.altered.clear();
    await page.reload();
    await page.getByText('Prête', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.voices()), 12);
    await close();
  });

  it('« Prête » ne se lit qu’après une ouverture vraiment venue du téléphone', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/settings`);
    await kept(page);
    await page.getByText('Presque prête. Ferme HKEYA, puis rouvre-la une fois avec du réseau.').waitFor();
    assert.equal(await page.getByText('Prête', { exact: true }).count(), 0);
    await page.reload();
    await page.getByText('Prête', { exact: true }).waitFor();
    await close();
  });
});

describe('proposer l’installation', () => {
  for (const [language, share, home, add] of [
    ['fr-FR', 'Partager', 'Sur l’écran d’accueil', 'Ajouter'],
    ['ar-TN', 'مشاركة', 'إضافة إلى الصفحة الرئيسية', 'إضافة'],
    ['en-GB', 'Share', 'Add to Home Screen', 'Add'],
  ]) {
    it(`sur un iPhone en « ${language} », avec les mots de ses menus`, async () => {
      const { page, errors, close } = await phone({
        onboarded: false,
        userAgent: IPHONE,
        hasTouch: true,
        locale: language,
      });
      await page.goto(`${server.url}/`);
      await page.getByRole('radio', { name: 'Français' }).click();
      await button(page, 'Installer HKEYA').click();
      const sheet = page.getByRole('dialog', { name: 'Installer HKEYA' });
      await sheet.getByText(`Touche les trois points à côté de l’adresse, puis « ${share} ».`).waitFor();
      await sheet.getByText(`Fais monter la liste, choisis « ${home} », puis « ${add} ».`).waitFor();
      assert.deepEqual(errors, []);
      await close();
    });
  }

  it('la carte de l’accueil s’écarte pour de bon, et la proposition reste dans les paramètres', async () => {
    const { page, close } = await phone({ userAgent: IPHONE, hasTouch: true });
    await page.goto(`${server.url}/`);
    await page.getByText('Installe HKEYA sur ton téléphone').waitFor();
    await button(page, 'Plus tard').click();
    await page.reload();
    await button(page, 'Écouter').first().waitFor();
    assert.equal(await page.getByText('Installe HKEYA sur ton téléphone').count(), 0);
    await page.goto(`${server.url}/settings`);
    await button(page, /^Installer HKEYA/).click();
    await page.getByRole('dialog', { name: 'Installer HKEYA' }).waitFor();
    await close();
  });

  it('ne propose rien une fois installée', async () => {
    const { page, close } = await phone({ onboarded: false, userAgent: IPHONE, hasTouch: true });
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await page.goto(`${server.url}/`);
    await button(page, 'Continuer').waitFor();
    assert.equal(await button(page, 'Installer HKEYA').count(), 0);
    await close();
  });

  it('ouverte depuis son icône, laisse la place du trait d’accueil ; dans un onglet, n’ajoute rien', async () => {
    const below = async (standalone) => {
      const { context, page, close } = await phone({ viewport: { width: 402, height: 874 } });
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34, bottomMax: 34 } });
      await page.addInitScript((on) => Object.defineProperty(navigator, 'standalone', { get: () => on }), standalone);
      await page.goto(`${server.url}/`);
      const tab = page.getByRole('tab', { name: 'Accueil' });
      await tab.waitFor();
      await page.waitForTimeout(300);
      const { y, height } = await tab.boundingBox();
      await close();
      return Math.round(874 - y - height);
    };
    assert.deepEqual({ onglet: await below(false), icone: await below(true) }, { onglet: 4, icone: 34 });
  });

  it('sur Android, laisse le navigateur poser sa question', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/`);
    await button(page, 'Écouter').first().waitFor();
    // Chrome n'envoie pas sa proposition à un navigateur piloté : on l'envoie à sa place.
    await page.evaluate(() => {
      const offer = new Event('beforeinstallprompt', { cancelable: true });
      offer.prompt = async () => ((window.asked = true), { outcome: 'accepted' });
      dispatchEvent(offer);
      window.held = offer.defaultPrevented;
    });
    await button(page, 'Installe HKEYA sur ton téléphone, Installer').click();
    await page.getByText('HKEYA est installée. Ouvre-la depuis son icône.').waitFor();
    assert.deepEqual(await page.evaluate(() => [window.held, window.asked]), [true, true]);
    assert.equal(await page.getByText('Installe HKEYA sur ton téléphone').count(), 0);
    await close();
  });
});
