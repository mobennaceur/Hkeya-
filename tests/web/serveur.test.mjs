/** L'application branchée sur un backend Supabase local : comptes, envoi du fichier audio, droits, écoute par adresse signée. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { device, launch, serveDist } from './navigateur.mjs';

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

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const playing = (page) =>
  page.waitForFunction(() => Number(document.querySelector('[role=slider]')?.getAttribute('aria-valuenow')) > 800);

async function join({ page, open }, name) {
  await open('/auth/sign-up');
  await page.getByLabel('Ton nom sur HKEYA').fill(name);
  await page.getByLabel('Adresse e-mail').fill(`${name.toLowerCase()}@exemple.tn`);
  await page.getByLabel('Mot de passe', { exact: true }).fill('couscous1');
  await button(page, 'Créer mon compte').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'));
}

async function tell({ page, open }, title, { secret = false } = {}) {
  await open('/record');
  await button(page, 'Commencer l’enregistrement').click();
  await page.waitForTimeout(4500);
  await button(page, 'Terminer').click();
  await page.waitForURL('**/publish/*');
  await page.getByLabel('Titre').fill(title);
  await page.getByRole('radio', { name: 'Le quartier' }).click();
  if (secret) await page.getByRole('radio', { name: /^Moi uniquement/ }).click();
  else await page.getByRole('checkbox').click();
  await button(page, secret ? 'Garder pour moi' : 'Publier').click();
  await page.waitForURL('**/story/*');
  return new URL(page.url()).pathname;
}

describe('application branchée sur Supabase', { skip: !connected && 'à lancer avec « npm run test:server »' }, () => {
  it('Leila raconte, Karim écoute, remercie et suit, sans jamais voir l’histoire privée', async () => {
    const leila = await device(browser, server.url);
    await join(leila, 'Leila');
    const open = await tell(leila, 'Le café de Bab Souika');
    const secret = await tell(leila, 'Entre moi et moi', { secret: true });

    const karim = await device(browser, server.url);
    await karim.open('/');
    await karim.page.getByRole('heading', { name: 'Le café de Bab Souika' }).waitFor();
    assert.equal(await karim.page.getByText('Entre moi et moi').count(), 0);
    await karim.open(secret);
    await karim.page.getByText('Cette histoire n’est plus disponible.').waitFor();

    await join(karim, 'Karim');
    await karim.open(open);
    await button(karim.page, 'Écouter').click();
    await button(karim.page, /^Ouvrir le lecteur/).click();
    await playing(karim.page);
    await karim.page.getByText('Un carreau de plus sur ton mur').waitFor({ timeout: 15_000 });
    await button(karim.page, 'Fermer').first().click();
    await button(karim.page, 'Merci').click();
    await button(karim.page, 'Merci envoyé').waitFor();
    await karim.page.getByRole('link', { name: 'Leila' }).click();
    await button(karim.page, 'Suivre').click();
    await button(karim.page, 'Tu suis').waitFor();
    await karim.open('/wall');
    await karim.page.getByText('1 carreau posé').waitFor();

    await leila.open('/notifications');
    await leila.page.getByText(/Karim.* te remercie pour «\s.*Le café de Bab Souika/).waitFor();
    await leila.page.getByText(/Karim.* suit ta porte/).waitFor();
    await leila.open('/settings');
    await leila.page.getByText('Serveur joignable').waitFor();
    assert.equal(await leila.page.getByText('Simuler une coupure réseau').count(), 0);

    // Suppression du compte : l'histoire et le profil disparaissent pour tout le monde.
    await button(leila.page, 'Supprimer mon compte').click();
    await leila.page.getByLabel(/écris SUPPRIMER/).fill('SUPPRIMER');
    await button(leila.page, 'Supprimer définitivement').click();
    await leila.page.getByText('Ton compte est supprimé').waitFor();
    await karim.open(open);
    await karim.page.getByText('Cette histoire n’est plus disponible.').waitFor();

    const unexpected = [...leila.errors, ...karim.errors].filter((e) => !/status of (400|404|406)/.test(e));
    assert.deepEqual(unexpected, []);
    await leila.close();
    await karim.close();
  });
});
