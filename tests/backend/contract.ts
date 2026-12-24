import { AppError, type ErrorCode } from '@/services/errors';
import type { Backend, PublishInput } from '@/services/ports';
import { recordings } from '@/services/recordings';

/**
 * Le contrat du backend, écrit une seule fois et vérifié sur les deux adaptateurs :
 * `demo` à chaque lancement de Jest, `supabase` par « npm run test:backend » sur un vrai moteur Postgres.
 */
export function describeBackend(
  name: string,
  make: () => Promise<Backend>,
  /** Donne à ces comptes plus d'un jour d'existence. */
  { age }: { age: (userIds: readonly string[]) => Promise<void> },
) {
  describe(`contrat du backend : ${name}`, () => {
    let backend: Backend;
    const mark = Date.now().toString(36);
    const account = (who: string) => ({
      name: who,
      email: `${who.toLowerCase()}.${mark}@exemple.tn`,
      password: 'couscous1',
    });
    const leila = account('Leila');
    const karim = account('Karim');

    const refused = async (action: Promise<unknown>, code: ErrorCode) => {
      const error = await action.then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe(code);
    };
    const as = async ({ email, password }: { email: string; password: string }) => {
      await backend.auth.signOut();
      await backend.auth.signIn({ email, password });
      return (await backend.people.me()).id;
    };
    let takes = 0;
    const publish = async (over: Partial<PublishInput> = {}) => {
      // Deux histoires ne paraissent jamais à la même milliseconde : l'ordre attendu reste sans ambiguïté.
      await new Promise((resolve) => setTimeout(resolve, 3));
      return backend.stories.publish({
        recording: await recordings.keep('file:///prise.m4a', `${mark}-${takes++}`),
        durationMs: 42_000,
        title: 'La radio sur le toit',
        summary: '',
        lang: 'fr',
        theme: 'koura',
        region: 'sousse',
        place: '',
        visibility: 'public',
        ...over,
      });
    };
    /** Sans texte cherché, les histoires d'exemple de la démonstration s'ajoutent aux nôtres : on filtre sur nos comptes. */
    const titles = async (filters: Parameters<Backend['stories']['list']>[0]) =>
      (await backend.stories.list(filters)).items.map((s) => s.title);

    /** Ouvre un nouveau compte et rend son identifiant. */
    const join = async (who: string) => {
      await backend.auth.signOut();
      const person = account(who);
      await backend.auth.signUp(person);
      return { ...person, id: (await backend.people.me()).id };
    };

    beforeAll(async () => {
      backend = await make();
    });

    it('répond quand on demande s’il est là', async () => {
      await expect(backend.ping()).resolves.toBeUndefined();
    });

    it('refuse à un visiteur ce qui demande un compte', async () => {
      expect(await backend.auth.session()).toBeNull();
      await refused(backend.library.savedIds(), 'authRequired');
      await refused(backend.people.me(), 'authRequired');
      await refused(backend.stories.mine(), 'authRequired');
      await refused(backend.stories.byId('00000000-0000-4000-8000-000000000000'), 'notFound');
    });

    it('crée un compte, reconnaît un doublon et un mauvais mot de passe', async () => {
      const seen: (string | null)[] = [];
      const stop = backend.auth.onChange((s) => seen.push(s?.email ?? null));
      expect(await backend.auth.signUp(leila)).toBe('signedIn');
      expect((await backend.auth.session())?.email).toBe(leila.email);
      expect(seen).toContain(leila.email);
      stop();
      expect(await backend.people.me()).toMatchObject({
        name: 'Leila',
        storyCount: 0,
        followerCount: 0,
        isSample: false,
      });
      await backend.auth.signOut();
      await refused(backend.auth.signUp(leila), 'emailTaken');
      await refused(backend.auth.signIn({ email: leila.email, password: 'mauvais1' }), 'credentials');
      expect(await backend.auth.signUp(karim)).toBe('signedIn');
    });

    it('change le mot de passe', async () => {
      await as(karim);
      await backend.auth.setPassword('brik-a-loeuf-2');
      await refused(as(karim), 'credentials');
      karim.password = 'brik-a-loeuf-2';
      await as(karim);
    });

    it('publie, retrouve et filtre une histoire', async () => {
      const id = await as(leila);
      const story = await publish({
        title: 'Le tramway de Sousse',
        place: 'Boujaafar',
        theme: 'houma',
        durationMs: 75_000,
      });
      expect(story).toMatchObject({
        title: 'Le tramway de Sousse',
        status: 'published',
        thanksCount: 0,
        segments: null,
        isSample: false,
      });
      expect(story.teller).toMatchObject({ id, name: 'Leila' });
      expect(await backend.stories.byId(story.id)).toEqual(story);
      expect((await backend.stories.mine()).map((s) => s.id)).toContain(story.id);
      expect(await backend.stories.audio(story)).toEqual({ uri: expect.any(String) });
      expect((await backend.people.teller(id)).storyCount).toBe(1);

      expect(await titles({ tellerId: id })).toEqual(['Le tramway de Sousse']);
      expect(
        await titles({ tellerId: id, theme: 'houma', region: 'sousse', langs: ['fr', 'tn'], length: 'medium' }),
      ).toHaveLength(1);
      expect(await titles({ tellerId: id, theme: 'bhar' })).toEqual([]);
      expect(await titles({ tellerId: id, region: 'sfax' })).toEqual([]);
      expect(await titles({ tellerId: id, langs: ['ar'] })).toEqual([]);
      expect(await titles({ tellerId: id, length: 'short' })).toEqual([]);
    });

    it('cherche sans se soucier des accents, des voyelles ni des variantes d’une lettre', async () => {
      const id = await as(leila);
      const story = await publish({
        title: 'حكاية من ڨابس',
        lang: 'tn',
        region: 'gabes',
        theme: 'bhar',
        summary: 'Élyssa et son frère',
      });
      for (const q of ['قابس', 'ڨابس', 'حِكَايَة', 'elyssa', 'ÉLYSSA frere', 'Gabès', 'La mer', 'leila']) {
        expect({
          q,
          found: (await backend.stories.list({ q, tellerId: id })).items.some((s) => s.id === story.id),
        }).toEqual({ q, found: true });
      }
      expect(await titles({ q: 'chameau', tellerId: id })).toEqual([]);
      expect(await titles({ q: '100% %_', tellerId: id })).toEqual([]);
      await backend.stories.remove(story.id);
      await refused(backend.stories.byId(story.id), 'notFound');
    });

    it('garde une histoire privée pour son auteur, puis la fait paraître à la date où elle devient publique', async () => {
      const id = await as(leila);
      const secret = await publish({ title: 'Le secret', visibility: 'private' });
      expect((await backend.stories.byId(secret.id)).visibility).toBe('private');
      expect(await titles({ tellerId: id })).not.toContain('Le secret');
      const later = await publish({ title: 'Après le secret' });

      await as(karim);
      await refused(backend.stories.byId(secret.id), 'notFound');
      expect(await backend.stories.byIds([secret.id])).toEqual([]);
      await refused(backend.stories.update(secret.id, { title: 'Volé' }), 'forbidden');
      await refused(backend.stories.update(later.id, { title: 'Volé' }), 'forbidden');
      await refused(backend.stories.remove(later.id), 'forbidden');
      await refused(backend.library.setSaved(secret.id, true), 'forbidden');

      await as(leila);
      const shown = await backend.stories.update(secret.id, { visibility: 'public', title: 'Le secret dévoilé' });
      expect(shown.title).toBe('Le secret dévoilé');
      expect((await titles({ tellerId: id })).slice(0, 2)).toEqual(['Le secret dévoilé', 'Après le secret']);
      await backend.stories.update(later.id, { visibility: 'private' });
      await backend.stories.update(later.id, { visibility: 'public' });
      expect((await titles({ tellerId: id })).slice(0, 2)).toEqual(['Le secret dévoilé', 'Après le secret']);
    });

    it('garde et remercie sans compter deux fois le même geste', async () => {
      await as(leila);
      const story = await publish({ title: 'La harissa de Néjia' });
      await refused(backend.library.setThanked(story.id, true), 'forbidden');
      await as(karim);
      await backend.library.setSaved(story.id, true);
      await backend.library.setSaved(story.id, true);
      expect(await backend.library.savedIds()).toEqual([story.id]);
      await backend.library.setThanked(story.id, true);
      await backend.library.setThanked(story.id, true);
      expect((await backend.stories.byId(story.id)).thanksCount).toBe(1);
      expect((await backend.stories.list({ sort: 'thanked', tellerId: story.teller.id })).items[0]?.id).toBe(story.id);
      await backend.library.setThanked(story.id, false);
      await backend.library.setSaved(story.id, false);
      expect((await backend.stories.byId(story.id)).thanksCount).toBe(0);
      expect(await backend.library.savedIds()).toEqual([]);
    });

    it('un carreau posé le reste, même si l’on réécoute depuis le début', async () => {
      await as(leila);
      const story = await publish({ title: 'Cent carreaux' });
      const me = await as(karim);
      const entry = (positionMs: number, completedAt: string | null) => ({
        storyId: story.id,
        positionMs,
        completedAt,
        updatedAt: new Date().toISOString(),
      });
      await backend.library.saveProgress([entry(12_000, null)], me);
      expect(await backend.library.progress()).toMatchObject([
        { storyId: story.id, positionMs: 12_000, completedAt: null },
      ]);
      const done = new Date(Date.now() - 1000).toISOString();
      await backend.library.saveProgress([entry(0, done)], me);
      await backend.library.saveProgress([entry(5_000, null)], me);
      expect(await backend.library.progress()).toMatchObject([
        { storyId: story.id, positionMs: 5_000, completedAt: done },
      ]);
      // Une écoute faite hors connexion la semaine dernière arrive après coup : elle ne remplace pas la plus récente.
      const old = new Date(Date.now() - 7 * 86_400_000).toISOString();
      await backend.library.saveProgress([{ ...entry(30_000, null), updatedAt: old }], me);
      expect(await backend.library.progress()).toMatchObject([
        { storyId: story.id, positionMs: 5_000, completedAt: done },
      ]);
      // Un téléphone en avance d'un an ne fige pas l'écoute : la suivante la remplace.
      const nextYear = new Date(Date.now() + 365 * 86_400_000).toISOString();
      await backend.library.saveProgress([{ ...entry(8_000, null), updatedAt: nextYear }], me);
      const [ahead] = await backend.library.progress();
      expect(Date.parse(ahead!.updatedAt)).toBeLessThanOrEqual(Date.now() + 1000);
      await new Promise((resolve) => setTimeout(resolve, 5));
      await backend.library.saveProgress([entry(9_000, null)], me);
      expect(await backend.library.progress()).toMatchObject([{ positionMs: 9_000, completedAt: done }]);

      await as(leila);
      expect(await backend.library.progress()).toEqual([]);
      // Une histoire effacée quitte aussi les murs : sans elle, son carreau n'ouvrirait plus rien.
      await backend.stories.remove(story.id);
      await as(karim);
      expect(await backend.library.progress()).toEqual([]);
    });

    it('suit un conteur, prévient de ses histoires et des mercis, selon les réglages', async () => {
      const leilaId = await as(leila);
      expect((await backend.inbox.list()).map((i) => i.kind)).toContain('welcome');
      const karimId = await as(karim);
      await backend.people.setFollowing(leilaId, true);
      await backend.people.setFollowing(leilaId, true);
      expect(await backend.people.followingIds()).toEqual([leilaId]);
      expect(await backend.people.following()).toMatchObject([{ id: leilaId, name: 'Leila' }]);
      expect((await backend.people.teller(leilaId)).followerCount).toBe(1);

      await as(leila);
      expect(await backend.inbox.list()).toContainEqual(
        expect.objectContaining({ kind: 'follow', actor: expect.objectContaining({ id: karimId }), readAt: null }),
      );
      const story = await publish({ title: 'Pour ceux qui suivent' });
      await publish({ title: 'Pour moi seule', visibility: 'private' });

      await as(karim);
      const news = (await backend.inbox.list()).filter((i) => i.kind === 'new_story' && !i.isSample);
      expect(news.map((i) => i.story?.title)).toEqual(['Pour ceux qui suivent']);
      // Un doigt qui hésite ne doit pas remplir la boîte de l'autre.
      await backend.library.setThanked(story.id, true);
      await backend.library.setThanked(story.id, false);
      await backend.library.setThanked(story.id, true);
      await backend.inbox.markRead(news[0]!.id);
      const unread = (await backend.inbox.list()).filter((i) => !i.readAt);
      expect(unread.length).toBeGreaterThan(0);
      expect(unread.map((i) => i.id)).not.toContain(news[0]!.id);
      await backend.inbox.markRead();
      expect((await backend.inbox.list()).every((i) => i.readAt)).toBe(true);
      await backend.inbox.saveSettings({ newStories: false, thanks: true, follows: true });
      expect(await backend.inbox.settings()).toEqual({ newStories: false, thanks: true, follows: true });

      await as(leila);
      expect((await backend.inbox.list()).filter((i) => i.kind === 'thanks' && i.story?.id === story.id)).toHaveLength(
        1,
      );
      await publish({ title: 'Sans bruit' });
      await as(karim);
      expect((await backend.inbox.list()).some((i) => i.story?.title === 'Sans bruit')).toBe(false);
    });

    it('bloquer coupe le lien dans les deux sens et fait disparaître les histoires', async () => {
      const karimId = await as(karim);
      const mine = await publish({ title: 'Une histoire de Karim' });
      const leilaId = await as(leila);
      expect((await backend.stories.byId(mine.id)).title).toBe('Une histoire de Karim');
      await backend.people.setBlocked(karimId, true);
      expect((await backend.people.blocked()).map((p) => p.id)).toEqual([karimId]);
      await refused(backend.stories.byId(mine.id), 'notFound');
      expect(await titles({ tellerId: karimId })).toEqual([]);
      expect((await backend.people.teller(leilaId)).followerCount).toBe(0);

      // Les notifications échangées partent avec le lien.
      expect((await backend.inbox.list()).some((i) => i.actor?.id === karimId)).toBe(false);

      await as(karim);
      expect((await backend.inbox.list()).some((i) => i.actor?.id === leilaId)).toBe(false);
      expect(await backend.people.followingIds()).toEqual([]);
      await refused(backend.people.setFollowing(leilaId, true), 'forbidden');
      const [hers] = (await backend.stories.list({ tellerId: leilaId })).items;
      await refused(backend.library.setThanked(hers!.id, true), 'forbidden');

      await as(leila);
      await backend.people.setBlocked(karimId, false);
      expect(await titles({ tellerId: karimId })).toEqual(['Une histoire de Karim']);
    });

    it('une histoire signalée n’est plus proposée à la personne qui la signale', async () => {
      const karimId = await as(karim);
      await as(leila);
      const [story] = (await backend.stories.list({ tellerId: karimId })).items;
      await backend.safety.report({ storyId: story!.id, reason: 'privacy', details: 'On me nomme.' });
      await backend.safety.report({ storyId: story!.id, reason: 'privacy', details: 'Encore.' });
      expect(await titles({ tellerId: karimId })).toEqual([]);
      await backend.safety.report({ tellerId: karimId, reason: 'other', details: '' });
      await as(karim);
      expect(await titles({ tellerId: karimId })).toEqual(['Une histoire de Karim']);
    });

    it('modifie le profil, et les histoires suivent le nouveau nom', async () => {
      const id = await as(leila);
      const me = await backend.people.updateMe({
        name: 'Leïla du Kef',
        bio: 'Je raconte ma rue.',
        region: 'kef',
        doorSeed: 12,
      });
      expect(me).toMatchObject({ id, name: 'Leïla du Kef', bio: 'Je raconte ma rue.', region: 'kef', doorSeed: 12 });
      expect((await backend.stories.list({ tellerId: id })).items[0]?.teller).toMatchObject({
        name: 'Leïla du Kef',
        doorSeed: 12,
      });
      expect((await backend.stories.list({ q: 'leila du kef', tellerId: id })).items.length).toBeGreaterThan(0);
    });

    it('pagine sans doublon ni oubli', async () => {
      const id = await as(karim);
      for (let i = 1; i <= 13; i++) await publish({ title: `Épisode ${i}` });
      const first = await backend.stories.list({ tellerId: id });
      expect(first.items).toHaveLength(12);
      expect(first.next).not.toBeNull();
      const second = await backend.stories.list({ tellerId: id }, first.next);
      expect(second.next).toBeNull();
      const all = [...first.items, ...second.items].map((s) => s.title);
      expect(all).toEqual([...Array.from({ length: 13 }, (_, i) => `Épisode ${13 - i}`), 'Une histoire de Karim']);
    });

    it('ne saute rien si une histoire disparaît entre deux pages', async () => {
      const id = await as(karim);
      const before = await backend.stories.list({ tellerId: id });
      await backend.stories.remove(before.items.at(-1)!.id);
      const after = await backend.stories.list({ tellerId: id }, before.next);
      expect([...before.items.slice(0, -1), ...after.items].map((s) => s.title)).toEqual([
        ...Array.from({ length: 11 }, (_, i) => `Épisode ${13 - i}`),
        'Épisode 1',
        'Une histoire de Karim',
      ]);
    });

    it('le même enregistrement envoyé deux fois donne une seule histoire, telle que le dernier formulaire la décrit', async () => {
      await join('Deuxfois');
      const recording = await recordings.keep('file:///prise.m4a', `${mark}-perdue`);
      // La première réponse s'est perdue : la personne croit que rien n'est parti, et se ravise.
      const first = await publish({ recording, title: 'Secret de famille', theme: 'dhikra' });
      const again = await publish({ recording, title: 'Notre secret', place: ' Sousse ', visibility: 'private' });
      expect(again).toMatchObject({ id: first.id, title: 'Notre secret', place: 'Sousse', visibility: 'private' });
      expect(await backend.stories.mine()).toMatchObject([{ id: first.id, visibility: 'private' }]);
      expect(await titles({ tellerId: first.teller.id })).toEqual([]);
    });

    it('refuse une écoute envoyée au nom d’un autre compte', async () => {
      const leilaId = await as(leila);
      const story = await publish({ title: 'Écoutée ailleurs' });
      await as(karim);
      const updatedAt = new Date().toISOString();
      const entry = { storyId: story.id, positionMs: 4000, completedAt: null, updatedAt };
      await refused(backend.library.saveProgress([entry], leilaId), 'forbidden');
      expect((await backend.library.progress()).filter((p) => p.storyId === story.id)).toEqual([]);
      await as(leila);
      expect((await backend.library.progress()).filter((p) => p.storyId === story.id)).toEqual([]);
      await backend.stories.remove(story.id);
    });

    it('limite les publications à vingt par jour, histoires effacées comprises', async () => {
      await join('Bavard');
      for (let n = 1; n <= 20; n++) await publish({ title: `Numéro ${n}`, visibility: 'private' });
      const [last] = await backend.stories.mine();
      await backend.stories.remove(last!.id);
      await refused(publish({ title: 'Une de trop' }), 'dailyLimit');
    });

    it('ne laisse personne parler au nom de HKEYA', async () => {
      const { name } = await (async () => {
        await backend.auth.signOut();
        await backend.auth.signUp({ ...account('Faussaire'), name: 'HKEYA officiel' });
        return backend.people.me();
      })();
      expect(name).toMatch(/^Voix \d{4}$/);
      await refused(backend.people.updateMe({ name: 'Équipe Hkeya' }), 'nameReserved');
      await refused(backend.people.updateMe({ name: 'حكاية' }), 'nameReserved');
      // Un caractère invisible au milieu du nom ne trompe pas la règle.
      await refused(backend.people.updateMe({ name: 'HK\u200bEYA' }), 'nameReserved');
      expect((await backend.people.updateMe({ name: 'Une vraie personne' })).name).toBe('Une vraie personne');
    });

    it('un nom ne devient public qu’avec une première histoire publique', async () => {
      const shy = await join('Discrete');
      await publish({ title: 'Pour moi', visibility: 'private' });
      await as(leila);
      await refused(backend.people.teller(shy.id), 'notFound');
      // Un identifiant ne suffit ni à la suivre, ni à la bloquer : l'un comme l'autre donnerait son nom.
      await refused(backend.people.setFollowing(shy.id, true), 'forbidden');
      await refused(backend.people.setBlocked(shy.id, true), 'forbidden');
      await as(shy);
      await publish({ title: 'Pour tous' });
      await as(leila);
      expect((await backend.people.teller(shy.id)).name).toBe('Discrete');
    });

    it('garde des textes propres : ni blancs aux bords, ni caractère qui retourne la ligne', async () => {
      await as(leila);
      const story = await publish({
        title: '  Deux\n mots \u202e',
        place: ' La\u200b Marsa ',
        summary: 'Une phrase.\n',
      });
      expect(story).toMatchObject({ title: 'Deux mots', place: 'La Marsa', summary: 'Une phrase.' });
      const changed = await backend.stories.update(story.id, { title: '\u2067Deux\tmots\u2069 ' });
      expect(changed.title).toBe('Deux mots');
      expect((await backend.people.updateMe({ name: ' Leïla\u200f  du Kef ' })).name).toBe('Leïla du Kef');
      await backend.stories.remove(story.id);
    });

    it('une histoire gardée pour soi ne se signale pas', async () => {
      await join('Reservee');
      const secret = await publish({ title: 'Pour moi seule', visibility: 'private' });
      await as(leila);
      await refused(backend.safety.report({ storyId: secret.id, reason: 'hate', details: '' }), 'forbidden');
    });

    it('trois signalements mettent une histoire de côté, sauf s’ils viennent de comptes ouverts exprès', async () => {
      const author = await join('Accuse');
      const story = await publish({ title: 'Contestée' });
      const witnesses = [await join('Temoin1'), await join('Temoin2'), await join('Temoin3'), await join('Temoin4')];
      const report = () => backend.safety.report({ storyId: story.id, reason: 'hate', details: '' });
      for (const witness of witnesses.slice(0, 3)) {
        await as(witness);
        await report();
      }
      await as(author);
      expect((await backend.stories.byId(story.id)).status).toBe('published');

      await age(witnesses.map((w) => w.id));
      await as(witnesses[3]!);
      await report();
      await refused(backend.stories.byId(story.id), 'notFound');
      await as(author);
      // L'auteur voit toujours son histoire, et sait où elle en est.
      expect((await backend.stories.byId(story.id)).status).toBe('review');
      expect((await backend.inbox.list()).map((i) => i.kind)).toContain('review');
    });

    it('propose la même histoire toute la journée', async () => {
      const [a, b] = [
        await backend.stories.ofTheDay('2026-12-24', 'fr'),
        await backend.stories.ofTheDay('2026-12-24', 'fr'),
      ];
      expect(a).not.toBeNull();
      expect(a?.lang).toBe('fr');
      expect(b?.id).toBe(a?.id);
    });

    it('supprime le compte et tout ce qu’il contenait', async () => {
      const id = await as(karim);
      await backend.auth.deleteAccount();
      expect(await backend.auth.session()).toBeNull();
      await refused(backend.people.teller(id), 'notFound');
      expect(await titles({ tellerId: id })).toEqual([]);
      await refused(backend.auth.signIn(karim), 'credentials');
    });
  });
}
