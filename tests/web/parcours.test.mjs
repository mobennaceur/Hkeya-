/** Parcours complets dans un vrai navigateur, avec un vrai stockage, de vrais gestes sur la carte et un vrai clavier. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';

import { day, device, launch, OUTING, serveDist } from './navigateur.mjs';

let server, browser;
before(async () => {
  server = await serveDist();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const shown = (locator) => locator.filter({ visible: true }).first();
const button = (page, name) => shown(page.getByRole('button', { name, exact: typeof name === 'string' }));
const heading = (page, name) => shown(page.getByRole('heading', { name }));
const saved = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('hkeya.local.v2') ?? '{"spaces":{}}').spaces.guest);

describe('parcours', () => {
  it('première ouverture, une idée, une sortie créée, réglée, et retrouvée après une fermeture', async () => {
    const { page, errors, open, close } = await device(browser, server.url, { onboarded: false });
    await open('/');
    await page.waitForURL('**/onboarding');
    await button(page, 'Trouver une sortie').click();
    await shown(page.getByLabel('Chercher un gouvernorat')).fill('sous');
    await page.getByRole('radio', { name: 'Sousse' }).click();
    await button(page, 'Continuer').click();
    await page.getByRole('checkbox', { name: 'Mer' }).click();
    await button(page, 'Voir mes idées').click();
    await heading(page, 'Où on va ?').waitFor();

    await button(page, 'Propose-moi une journée').click();
    await button(page, 'Une autre idée').click();
    await button(page, 'Créer la sortie').click();
    await page.waitForURL('**/outing/*-*');
    await shown(page.getByText('Départ de Sousse', { exact: true })).waitFor();

    // Une note tapée d'une traite : aucune lettre ne se perd entre deux dessins de l'écran.
    const note = 'Rendez-vous à 8 h 45 devant la pharmacie, chez Leïla. Code 4512.';
    await shown(page.getByLabel('Note')).pressSequentially(note);
    assert.equal(await shown(page.getByLabel('Note')).inputValue(), note);
    await shown(page.getByLabel('Ajouter un prénom')).fill('Youssef');
    await page.keyboard.press('Enter');
    await button(page, 'De l’eau').click();
    // On ferme sans attendre la demi-seconde de l'enregistrement.
    await page.waitForTimeout(700);
    await page.reload();
    await shown(page.getByText('Youssef', { exact: true })).waitFor();
    assert.equal(await shown(page.getByLabel('Note')).inputValue(), note);
    const { outings } = await saved(page);
    assert.equal(outings.length, 1);
    assert.deepEqual([outings[0].from, outings[0].people, outings[0].pack.map((p) => p.text)], ['sousse', ['Youssef'], ['De l’eau']]); // prettier-ignore
    assert.deepEqual(errors, []);
    await close();
  });

  it('la carte : s’approcher, ouvrir un groupe, toucher un repère, glisser sans rien ouvrir', async () => {
    const { page, errors, open, close } = await device(browser, server.url);
    await open('/map');
    const map = page.getByRole('group', { name: 'Carte de la Tunisie' });
    const pins = map.getByRole('button', { name: /sur la carte/ });
    const groups = map.getByRole('button', { name: /^\d+ lieux$/ });
    await groups.first().waitFor();
    const [alone, together] = [await pins.count(), await groups.count()];
    const total = async () => {
      const names = await groups.evaluateAll((all) => all.map((el) => parseInt(el.getAttribute('aria-label'), 10)));
      return (await pins.count()) + names.reduce((sum, n) => sum + n, 0);
    };
    assert.equal(await total(), 31);
    // Un groupe s'ouvre : on s'en approche, et ses repères se séparent.
    await groups.first().click();
    await page.waitForTimeout(500);
    await button(page, 'Réduire').click();
    for (let i = 0; i < 6; i++) await button(page, 'Réduire').click();
    await page.waitForTimeout(500);
    assert.deepEqual([await pins.count(), await groups.count()], [alone, together], 'on revient au pays entier');

    // Glisser déplace la carte et n'ouvre rien, même en partant d'un repère.
    const pin = map.getByRole('button', { name: /Sbeïtla/ });
    const from = await pin.boundingBox();
    await button(page, 'Agrandir').click();
    await page.waitForTimeout(500);
    const start = await pin.boundingBox();
    assert.ok(start.x !== from.x || start.y !== from.y, 'la carte s’est approchée');
    await page.mouse.move(start.x + 16, start.y + 16);
    await page.mouse.down();
    await page.mouse.move(start.x - 60, start.y - 40, { steps: 8 });
    await page.mouse.up();
    const end = await pin.boundingBox();
    assert.ok(Math.abs(end.x - start.x + 76) < 6 && Math.abs(end.y - start.y + 56) < 6, JSON.stringify({ start, end }));
    assert.equal(await button(page, /Sbeïtla.*de route/).count(), 0);

    // Un appui montre le lieu, un second appui mène à sa page.
    await pin.click();
    await button(page, /Sbeïtla.*de route/).click();
    await page.waitForURL('**/place/sbeitla');
    await heading(page, /Sbeïtla/).waitFor();
    assert.deepEqual(errors, []);
    await close();
  });

  it('chercher depuis l’accueil : le clavier s’ouvre dans le champ, le résultat mène au lieu', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/');
    await shown(page.getByRole('search')).click();
    await page.waitForURL('**/map');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Chercher un lieu');
    await page.keyboard.type('flamants');
    await button(page, /^Le lac Ichkeul, .+, 1 h 35/).click();
    await page.waitForURL('**/place/ichkeul');
    await close();
  });

  it('au clavier : Entrée ouvre une feuille, Échap la ferme, et le focus revient d’où il venait', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/map');
    await button(page, 'Filtres').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Filtres' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').first().waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Filtres');
    await close();
  });

  it('envoyer le programme et le mettre au calendrier', async () => {
    const { page, context, open, close } = await device(browser, server.url, { full: true });
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }));
    await open(`/outing/${OUTING}`);
    await button(page, 'Envoyer le programme').click();
    await page.getByText('Programme copié. Colle-le dans ton message.').first().waitFor();
    const message = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(message, /^Zaghouan, /);
    assert.match(message, /9 h : départ de Tunis\n10 h : Zaghouan/);
    // Les prénoms et la note restent sur l'appareil.
    assert.doesNotMatch(message, /Youssef|pharmacie/);

    await button(page, 'Mettre au calendrier').click();
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Celui du téléphone').click()]);
    const file = await readFile(await download.path(), 'utf8');
    assert.match(file, new RegExp(`DTSTART:${day(1).replaceAll('-', '')}T090000`));
    await button(page, 'Mettre au calendrier').click();
    await context.route('https://calendar.google.com/**', (route) => route.fulfill({ body: 'Google' }));
    const [tabOpened] = await Promise.all([context.waitForEvent('page'), button(page, 'Google Agenda').click()]);
    const asked = new URL(tabOpened.url());
    assert.equal(asked.searchParams.get('text'), 'Zaghouan');
    await close();
  });

  it('la position du navigateur donne le départ, sans quitter l’appareil', async () => {
    const { page, open, close } = await device(browser, server.url, { here: { latitude: 35.83, longitude: 10.63 } });
    const asked = [];
    page.on('request', (request) => asked.push(request.url()));
    await open('/');
    await button(page, /depuis Tunis$/).click();
    await button(page, 'Utiliser ma position').click();
    await button(page, /depuis Ma position$/).waitFor();
    assert.deepEqual(asked.filter((url) => /35\.8|10\.6/.test(url) || !url.startsWith(server.url)), []); // prettier-ignore
    await close();
  });

  it('changer de langue retourne la page sur-le-champ, et le choix reste après une fermeture', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/settings');
    await button(page, /^Langue de l’application/).click();
    await page.getByRole('radio', { name: 'عربي' }).click();
    await page.waitForFunction(() => document.documentElement.dir === 'rtl');
    await page.reload();
    await page.waitForFunction(
      () => document.documentElement.dir === 'rtl' && document.documentElement.lang.startsWith('ar'),
    );
    await heading(page, 'الإعدادات').waitFor();
    await close();
  });
});
