/** Parcours complets dans un vrai navigateur, avec un vrai lecteur audio, un vrai enregistreur et un vrai stockage. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { device, launch, serveDist } from './navigateur.mjs';

let server, browser;
before(async () => {
  server = await serveDist();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** Nombre d'enregistrements gardés par le navigateur. */
const recordingsLeft = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('hkeya-recordings');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const count = request.result.transaction('audio').objectStore('audio').count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
  );

describe('parcours', () => {
  it('première ouverture, écoute réelle, texte qui suit, carreau posé et retrouvé après une fermeture', async () => {
    const { page, errors, open, close } = await device(browser, server.url, { onboarded: false });
    await open('/');
    await page.waitForURL('**/onboarding');
    await button(page, 'Continuer').click();
    for (let i = 0; i < 5; i++) await button(page, 'Appuie sur le carreau.').click();
    await button(page, 'Continuer').click();
    await button(page, 'Commencer à écouter').click();
    await page.waitForURL((u) => u.pathname === '/');

    await button(page, 'Écouter').click();
    await button(page, /^Ouvrir le lecteur/).click();
    const slider = page.getByRole('slider', { name: 'Position dans l’histoire' });
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 1500,
    );
    const max = Number(await slider.getAttribute('aria-valuemax'));
    assert.ok(max > 50_000, `durée lue : ${max}`);

    // Aller près de la fin au clavier, puis laisser finir pour de vrai.
    await slider.focus();
    await page.keyboard.press('End');
    await page.getByText('Un carreau de plus sur ton mur').waitFor({ timeout: 15_000 });
    await button(page, 'Fermer').first().click();
    await page.getByRole('tab', { name: 'Mon mur' }).click();
    await page.getByText('1 carreau posé').waitFor();
    await page.reload();
    await page.getByText('1 carreau posé').waitFor();
    assert.deepEqual(errors, []);
    await close();
  });

  it('enregistrer sa voix, compléter, publier, réécouter, retrouver après une fermeture, puis supprimer', async () => {
    const { page, errors, open, close } = await device(browser, server.url);
    await open('/record');
    await button(page, 'Commencer l’enregistrement').click();
    await page.getByText('On t’écoute').waitFor();
    await page.waitForTimeout(2500);
    await button(page, 'Mettre en pause').click();
    await page.getByText('En pause').waitFor();
    await button(page, 'Reprendre l’enregistrement').click();
    await page.waitForTimeout(2500);
    await button(page, 'Terminer').click();
    await page.waitForURL('**/publish/*');

    // Le brouillon survit à une fermeture en pleine saisie.
    await page.getByLabel('Titre').fill('La radio sur le toit');
    await page.getByRole('radio', { name: 'Souvenirs' }).click();
    await page.waitForTimeout(900);
    await page.reload();
    await page.getByText(/^Brouillon retrouvé/).waitFor();
    assert.equal(await page.getByLabel('Titre').inputValue(), 'La radio sur le toit');

    // La prise se réécoute avant même la publication.
    await button(page, 'Réécouter ma prise').click();
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 800,
    );

    await page.getByRole('checkbox').click();
    await button(page, 'Publier').click();
    await page.waitForURL('**/auth/sign-up*');
    await page.getByLabel('Ton nom sur HKEYA').fill('Ben');
    await page.getByLabel('Adresse e-mail').fill('ben@exemple.tn');
    await page.getByLabel('Mot de passe', { exact: true }).fill('couscous1');
    await button(page, 'Créer mon compte').click();
    // La publication demandée avant l'inscription part toute seule.
    await page.waitForURL('**/story/*');
    await page.getByText('Ton histoire est publiée').waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'La radio sur le toit' }).waitFor();
    await button(page, 'Écouter').click();
    await button(page, /^Ouvrir le lecteur/).click();
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 800,
    );
    await button(page, 'Fermer').first().click();

    assert.equal(await recordingsLeft(page), 1);
    await button(page, 'Autres actions').click();
    await button(page, 'Supprimer l’histoire').click();
    await page.getByText('Personne ne pourra plus l’écouter.').waitFor();
    await button(page, 'Supprimer l’histoire').last().click();
    await page.getByText('Histoire supprimée').waitFor();
    await open('/profile');
    await page.getByText('Tu n’as encore rien raconté').waitFor();
    assert.equal(await recordingsLeft(page), 0, 'l’enregistrement supprimé ne doit pas rester sur l’appareil');
    assert.deepEqual(errors, []);
    await close();
  });

  it('une feuille se ferme au clavier et rend la main à la page', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/explore');
    await button(page, 'Région').click();
    await page.getByRole('dialog', { name: 'Région' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').first().waitFor({ state: 'detached' });
    await close();
  });

  it('micro refusé, puis accordé : l’écran l’explique, et « Réessayer » enregistre pour de bon', async () => {
    const { page, open, close } = await device(browser, server.url);
    await page.addInitScript(() => {
      const { mediaDevices } = navigator;
      const real = mediaDevices.getUserMedia.bind(mediaDevices);
      window.allowed = false;
      mediaDevices.getUserMedia = (wanted) =>
        window.allowed ? real(wanted) : Promise.reject(new DOMException('refusé', 'NotAllowedError'));
    });
    await open('/record');
    await button(page, 'Commencer l’enregistrement').click();
    await page.getByText(/Le navigateur n’a pas ouvert le micro/).waitFor();
    await page.evaluate(() => {
      window.allowed = true;
    });
    await button(page, 'Réessayer').click();
    await page.getByText('On t’écoute').waitFor();
    await close();
  });

  it('au clavier : Entrée suit un lien, et le focus revient sur le bouton qui avait ouvert une feuille', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/story/demo-elyssa');
    await button(page, 'Autres actions').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog').first().waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').first().waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Autres actions');
    await page.getByRole('link', { name: /^Dar HKEYA/ }).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/teller/*');
    await close();
  });

  it('au clavier : le curseur se laisse atteindre, se cerne, et les flèches déplacent l’écoute', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/story/demo-elyssa');
    await button(page, 'Écouter').click();
    await button(page, /^Ouvrir le lecteur/).click();
    const slider = page.getByRole('slider', { name: 'Position dans l’histoire' });
    await slider.waitFor();
    await button(page, 'Mettre en pause').click();
    const ring = () => slider.evaluate((el) => getComputedStyle(el.lastElementChild).boxShadow);
    const now = async () => Number(await slider.getAttribute('aria-valuenow'));
    assert.equal(await ring(), 'none');
    for (let i = 0; i < 15 && !(await slider.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press('Shift+Tab');
    assert.notEqual(await ring(), 'none');
    const before = await now();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    assert.ok((await now()) - before >= 4900, `de ${before} à ${await now()}`);
    await page.keyboard.press('Tab');
    assert.equal(await ring(), 'none');
    await close();
  });

  it('un son qui ne vient pas par morceaux, refusé ou sans réponse, se demande d’un bloc', async () => {
    for (const treat of [(route) => route.abort(), () => undefined]) {
      const { page, open, close } = await device(browser, server.url);
      let blocks = 0;
      await page.route('**/*.mp3', (route) => {
        if (route.request().headers().range) return treat(route);
        blocks++;
        return route.continue();
      });
      await open('/story/demo-harissa');
      await button(page, 'Écouter').first().click();
      await button(page, /^Ouvrir le lecteur/).click();
      await page.waitForFunction(
        () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 1000,
        undefined,
        { timeout: 15_000 },
      );
      assert.equal(blocks, 1);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await close();
    }
  });

  it('reprend une histoire commencée depuis n’importe quelle liste', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/story/demo-elyssa');
    await button(page, 'Écouter').click();
    await button(page, /^Ouvrir le lecteur/).click();
    const slider = page.getByRole('slider', { name: 'Position dans l’histoire' });
    await slider.focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 20_000,
    );
    await button(page, 'Mettre en pause').last().click();
    await open('/explore?theme=ousoura');
    await button(page, /^Reprendre à 0:2\d, La peau de bœuf/).click();
    await button(page, /^Ouvrir le lecteur/).click();
    await page.waitForFunction(
      () => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 20_000,
    );
    await close();
  });
});
