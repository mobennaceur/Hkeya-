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

/** Les grandes images, telles que le serveur d'essai les nomme. Les vignettes, elles, viennent avec l'application. */
const largeImages = (dir) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((name) => /places\/[^/]+\.webp$/.test(name));
const ALL = 31;

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const PREFERENCES = JSON.stringify({ state: { locale: 'fr', onboarded: true }, version: 2 });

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
  // Grandes images gardées par la version la plus récente.
  await context.addInitScript(() => {
    window.images = async () => {
      const names = (await caches.keys()).filter((name) => name.startsWith('hkeya-'));
      if (names.length !== 1) return 0;
      return (await (await caches.open(names[0])).keys()).filter((r) => /places\/[^/]+\.webp$/.test(r.url)).length;
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { context, page, errors, close: () => context.close() };
}
/** La première visite range toute l'application sur le téléphone, puis les grandes images une à une. */
const kept = (page, count = ALL) =>
  page.evaluate(async (wanted) => {
    await navigator.serviceWorker.ready;
    for (let tries = 0; (await window.images()) < wanted; tries++) {
      if (tries > 400) throw new Error(`il manque des images : ${await window.images()} sur ${wanted}`);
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
    readFileSync(join(server.dir, name), 'utf8').replace(/hkeya-\d+\.\d+\.\d+-\w+/, 'hkeya-suivante'),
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
    await page.goto(`${server.url}/place/el-jem`);
    await page.getByRole('heading', { name: 'El Jem' }).waitFor();
    // La page 404 a servi l'application : c'est ainsi que GitHub Pages répond à une adresse profonde.
    assert.deepEqual(errors.splice(0), [
      'Failed to load resource: the server responded with a status of 404 (Not Found)',
    ]);
    // La bande derrière l'heure prolonge le ciel de l'image, puis reprend la couleur des écrans.
    assert.notEqual(await band(page), '#F8F5EF');
    await button(page, 'Retour').click();
    await page.getByRole('tab', { name: 'Carte' }).click();
    await page.waitForURL(`${server.url}/map`);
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

  it('sans réseau après une première visite : on ouvre un lieu, son image, la carte, et on crée une sortie qui reste', async () => {
    const { context, page, errors, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    await context.setOffline(true);
    await page.goto(`${server.url}/place/zaghouan`);
    await page.getByRole('heading', { name: 'Zaghouan' }).waitFor();
    await page.waitForFunction(() =>
      [...document.images].some((image) => /zaghouan/.test(image.src) && image.naturalWidth === 960),
    );
    await button(page, 'Organiser la sortie').click();
    await button(page, 'Créer la sortie').click();
    await page.getByRole('heading', { name: 'Le déroulé' }).waitFor();
    await page.reload();
    await page.getByText('Départ de Tunis', { exact: true }).waitFor();
    await page.goto(`${server.url}/map`);
    await page.getByRole('group', { name: 'Carte de la Tunisie' }).getByRole('button').first().waitFor();
    assert.deepEqual(errors, []);
    await close();
  });

  it('une nouvelle version prend la place de l’ancienne quand on quitte l’application des yeux, jamais pendant une saisie', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/`);
    await kept(page);
    await page.goto(`${server.url}/suggest`);
    await page.getByRole('textbox', { name: 'Nom du lieu' }).fill('Plage de Rimel');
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
    assert.equal(await page.getByRole('textbox', { name: 'Nom du lieu' }).inputValue(), 'Plage de Rimel');

    await button(page, 'Fermer').click();
    await page.getByRole('heading', { name: 'Où on va ?' }).waitFor();
    await Promise.all([page.waitForEvent('load'), look('hidden')]);
    assert.equal(await page.evaluate(() => window.sameVisit), undefined);
    assert.deepEqual(await page.evaluate(() => caches.keys()), ['hkeya-suivante']);
    // Ce qui n'a pas changé ne se télécharge pas une seconde fois : ni les images, ni les écrans.
    await kept(page);
    assert.ok(server.asked.includes('sw.js') && server.asked.includes('index.html'));
    assert.deepEqual(
      server.asked.filter((name) => /[.-][0-9a-f]{32}\./.test(name)),
      [],
    );
    server.altered.clear();
    await close();
  });

  it('remplace sur-le-champ l’application de la version 1, sans attendre qu’on la quitte', async () => {
    const { page, close } = await phone();
    const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    const old = (name) => readFileSync(join(server.dir, name), 'utf8').replaceAll(`hkeya-${version}-`, 'hkeya-1.0.0-');
    // Ce qu'un téléphone a gardé de la version 1 : sa page, son service, et l'adresse d'un écran disparu.
    server.altered.set('sw.js', old('sw.js'));
    server.altered.set('index.html', old('index.html'));
    server.altered.set('404.html', old('index.html'));
    await page.goto(`${server.url}/`);
    await kept(page);
    await page.goto(`${server.url}/wall`);
    await page.evaluate(() => (window.oldVisit = true));
    server.altered.clear();
    await Promise.all([
      page.waitForURL(`${server.url}/`),
      page.evaluate(() => navigator.serviceWorker.ready.then((registration) => registration.update())),
    ]);
    await page.getByRole('heading', { name: 'Où on va ?' }).waitFor();
    assert.equal(await page.evaluate(() => window.oldVisit), undefined);
    assert.ok((await page.evaluate(() => caches.keys())).every((name) => name.startsWith(`hkeya-${version}-`)));
    await close();
  });
});

describe('garder les grandes images', () => {
  it('coupé en route, le téléchargement reprend à l’ouverture suivante, et les réglages disent où il en est', async () => {
    const lost = largeImages(server.dir).slice(0, 5);
    // La coupure : cinq images ne répondent plus.
    lost.forEach((name) => server.altered.set(name, null));
    const { page, close } = await phone();
    await page.goto(`${server.url}/settings`);
    await page.getByText('Sans réseau', { exact: true }).waitFor();
    await kept(page, ALL - 5);
    await page.getByText(`${ALL - 5} images sur ${ALL}`, { exact: true }).waitFor();
    assert.equal(await page.getByText('Prête', { exact: true }).count(), 0);
    server.altered.clear();
    await page.reload();
    await page.getByText('Prête', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.images()), ALL);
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

  it('la carte de l’accueil s’écarte pour de bon, et la proposition reste dans les réglages', async () => {
    const { page, close } = await phone({ userAgent: IPHONE, hasTouch: true });
    await page.goto(`${server.url}/`);
    await page.getByText('Installe HKEYA sur ton téléphone').waitFor();
    await button(page, 'Plus tard').click();
    await page.reload();
    await page.getByRole('heading', { name: 'Où on va ?' }).waitFor();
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
    await button(page, 'Trouver une sortie').waitFor();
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
      const tab = page.getByRole('tab', { name: 'Découvrir' });
      await tab.waitFor();
      await page.waitForTimeout(300);
      const { y, height } = await tab.boundingBox();
      await close();
      return Math.round(874 - y - height);
    };
    assert.deepEqual({ onglet: await below(false), icone: await below(true) }, { onglet: 14, icone: 22 });
  });

  it('sur Android, laisse le navigateur poser sa question', async () => {
    const { page, close } = await phone();
    await page.goto(`${server.url}/`);
    await page.getByRole('heading', { name: 'Où on va ?' }).waitFor();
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
