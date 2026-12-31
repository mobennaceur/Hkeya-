/** L'application branchée sur un backend Supabase local : comptes, carnet qui suit d'un appareil à l'autre, droits, propositions. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { device, launch, OUTING, serveDist } from './navigateur.mjs';

const connected = process.env.HKEYA_DIST === 'dist-serveur';

let server, browser;
before(async () => {
  if (!connected) return;
  server = await serveDist();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const shown = (locator) => locator.filter({ visible: true }).first();
const button = (page, name) => shown(page.getByRole('button', { name, exact: typeof name === 'string' }));
const text = (page, words) => shown(page.getByText(words));

async function enter({ page, open }, name, path) {
  await open(path);
  if (path === '/auth/sign-up') await shown(page.getByLabel('Ton prénom')).fill(name);
  await shown(page.getByLabel('Adresse e-mail')).fill(`${name.toLowerCase()}@exemple.tn`);
  await shown(page.getByLabel('Mot de passe', { exact: true })).fill('couscous1');
  await button(page, path === '/auth/sign-up' ? 'Créer mon compte' : 'Se connecter').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'));
}

describe('application branchée sur Supabase', { skip: !connected && 'à lancer avec « npm run test:server »' }, () => {
  it('le carnet de Leila la suit sur un autre téléphone, et Karim n’en voit rien', async () => {
    // Leila a déjà organisé des sorties sans compte. Elle en ouvre un : tout part avec elle.
    const phone = await device(browser, server.url, { full: true });
    await enter(phone, 'Leila', '/auth/sign-up');
    await phone.open('/notebook');
    await phone.page.getByRole('heading', { name: /Carnet de .*Leila/ }).waitFor();
    await phone.page.getByRole('tab', { name: 'Gardés 3' }).waitFor();
    await phone.open('/settings');
    await text(phone.page, 'Serveur joignable').waitFor();
    assert.equal(await phone.page.getByText('Simuler une coupure réseau').count(), 0);

    const tablet = await device(browser, server.url);
    await enter(tablet, 'Leila', '/auth/sign-in');
    await tablet.open('/outings');
    await button(tablet.page, /^Zaghouan, /).click();
    await text(tablet.page, 'Déjeuner').waitFor();
    await button(tablet.page, /Changer$/).click();
    await button(tablet.page, 'Plus tard').click();
    await tablet.page.keyboard.press('Escape');
    await tablet.page.waitForTimeout(1500);
    await phone.open(`/outing/${OUTING}`);
    await text(phone.page, '9 h 30').waitFor();

    const karim = await device(browser, server.url);
    await enter(karim, 'Karim', '/auth/sign-up');
    await karim.open('/outings');
    await text(karim.page, 'Rien de prévu pour l’instant').waitFor();
    await karim.open(`/outing/${OUTING}`);
    await text(karim.page, 'Cette sortie a été supprimée.').waitFor();

    // Compte supprimé : plus rien à retrouver, sur aucun appareil.
    await phone.open('/settings');
    await button(phone.page, 'Supprimer mon compte').click();
    await shown(phone.page.getByLabel(/écris SUPPRIMER/)).fill('SUPPRIMER');
    await button(phone.page, 'Supprimer définitivement').click();
    await text(phone.page, 'Ton compte est supprimé').waitFor();
    await phone.open('/auth/sign-in');
    await shown(phone.page.getByLabel('Adresse e-mail')).fill('leila@exemple.tn');
    await shown(phone.page.getByLabel('Mot de passe', { exact: true })).fill('couscous1');
    await button(phone.page, 'Se connecter').click();
    await text(phone.page, 'Adresse ou mot de passe incorrect.').waitFor();

    const unexpected = [phone, tablet, karim].flatMap((d) => d.errors).filter((e) => !/status of 40\d/.test(e));
    assert.deepEqual(unexpected, []);
    for (const open of [phone, tablet, karim]) await open.close();
  });

  it('proposer un lieu demande un compte, puis attend une réponse', async () => {
    const { page, open, close } = await device(browser, server.url);
    await open('/suggest');
    await text(page, 'Avec un compte, on peut te répondre.').waitFor();
    assert.equal(await page.getByText('En démonstration').count(), 0);
    await enter({ page, open }, 'Selma', '/auth/sign-up');
    await open('/suggest');
    await shown(page.getByLabel('Nom du lieu')).fill('Plage de Rimel');
    await shown(page.getByLabel('Pourquoi faut-il y aller ?')).fill('Longue plage calme, des dunes et une épave.');
    await button(page, 'Envoyer ma proposition').click();
    await text(page, 'Proposition enregistrée').waitFor();
    await open('/notebook');
    await page.getByRole('tab', { name: 'Proposés 1' }).click();
    await text(page, 'Reçue').waitFor();
    await close();
  });
});
