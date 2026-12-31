import { today } from '@/lib/days';
import { LIMITS, type Outing, type SuggestionInput } from '@/lib/domain';
import { newId } from '@/lib/id';
import { AppError, type ErrorCode } from '@/services/errors';
import type { Backend } from '@/services/ports';

export const outingOf = (over: Partial<Outing> = {}): Outing => ({
  id: newId(),
  title: 'Zaghouan',
  day: '2027-01-02',
  startsAt: '09:00',
  from: 'tunis',
  stops: [
    { id: newId(), placeId: 'zaghouan', label: '', minutes: 180 },
    { id: newId(), placeId: null, label: 'Déjeuner', minutes: 60 },
    { id: newId(), placeId: 'takrouna', label: '', minutes: 90 },
  ],
  people: ['Leïla', 'Youssef'],
  pack: [
    { id: newId(), text: 'De l’eau', done: true },
    { id: newId(), text: 'Chapeau', done: false },
  ],
  note: 'Appeler tata Fatma',
  updatedAt: new Date().toISOString(),
  ...over,
});

const suggestionOf = (over: Partial<SuggestionInput> = {}): SuggestionInput => ({
  name: 'Plage de Rimel',
  region: 'bizerte',
  kind: 'sea',
  text: 'Une longue plage calme, avec des dunes derrière.',
  ...over,
});

/**
 * Le contrat du backend, écrit une seule fois et vérifié sur les deux adaptateurs :
 * `demo` à chaque lancement de Jest, `supabase` par « npm run test:backend » sur un vrai moteur Postgres.
 */
export function describeBackend(name: string, make: () => Promise<Backend>) {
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
    };
    const join = async (who: string) => {
      const created = account(who);
      await backend.auth.signOut();
      await backend.auth.signUp(created);
      return created;
    };
    /** Sans la date d'enregistrement, que chaque source écrit à sa façon. */
    const plain = ({ updatedAt: _, ...outing }: Outing) => outing;

    beforeAll(async () => {
      backend = await make();
    });

    it('répond quand on demande s’il est là', async () => {
      await expect(backend.ping()).resolves.toBeUndefined();
    });

    it('sans compte, garde un lieu, une visite et une sortie sur l’appareil', async () => {
      expect(await backend.auth.session()).toBeNull();
      expect(await backend.people.me()).toBeNull();
      await backend.notebook.setSaved('djerba', true);
      await backend.notebook.setSaved('el-jem', true);
      expect(await backend.notebook.saved()).toEqual(['el-jem', 'djerba']);
      await backend.notebook.saveVisit({ placeId: 'kairouan', day: '2026-10-04', note: 'Superbe' });
      const outing = outingOf();
      await backend.outings.save(outing);
      expect((await backend.outings.list()).map(plain)).toEqual([plain(outing)]);
    });

    it('à l’ouverture d’un compte, ce que l’appareil gardait suit la personne, une seule fois', async () => {
      expect(await backend.auth.signUp(leila)).toBe('signedIn');
      expect(await backend.adopt()).toBe(4);
      expect(await backend.adopt()).toBe(0);
      expect(await backend.notebook.saved()).toEqual(['el-jem', 'djerba']);
      expect(await backend.notebook.visits()).toEqual([{ placeId: 'kairouan', day: '2026-10-04', note: 'Superbe' }]);
      expect(await backend.outings.list()).toHaveLength(1);
      await backend.auth.signOut();
      expect(await backend.outings.list()).toEqual([]);
      await as(leila);
      expect(await backend.outings.list()).toHaveLength(1);
    });

    it('reconnaît un doublon et un mauvais mot de passe', async () => {
      await backend.auth.signOut();
      await refused(backend.auth.signUp({ ...leila, email: leila.email.toUpperCase() }), 'emailTaken');
      await refused(backend.auth.signIn({ ...leila, password: 'mauvais99' }), 'credentials');
      await refused(backend.auth.signIn({ ...leila, email: 'personne@exemple.tn' }), 'credentials');
      const told: (string | undefined)[] = [];
      const stop = backend.auth.onChange((session) => told.push(session?.email));
      await backend.auth.signIn(leila);
      expect((await backend.auth.session())?.email).toBe(leila.email);
      expect((await backend.people.me())!.name).toBe('Leila');
      await backend.auth.signOut();
      expect(told).toEqual([leila.email, undefined]);
      stop();
    });

    it('change le mot de passe', async () => {
      await as(leila);
      await backend.auth.setPassword('lablabi22');
      await backend.auth.signOut();
      await refused(backend.auth.signIn(leila), 'credentials');
      leila.password = 'lablabi22';
      await backend.auth.signIn(leila);
    });

    it('garde un lieu sans doublon, le dernier en tête, et sait l’oublier', async () => {
      await join('Gardienne');
      await backend.notebook.setSaved('douz', true);
      await backend.notebook.setSaved('chebika', true);
      await backend.notebook.setSaved('chebika', true);
      expect(await backend.notebook.saved()).toEqual(['chebika', 'douz']);
      await backend.notebook.setSaved('chebika', false);
      await backend.notebook.setSaved('chebika', false);
      expect(await backend.notebook.saved()).toEqual(['douz']);
    });

    it('un lieu ne figure qu’une fois dans les visites, avec sa dernière date', async () => {
      await join('Visiteuse');
      await backend.notebook.saveVisit({ placeId: 'douz', day: '2026-03-01', note: '' });
      await backend.notebook.saveVisit({ placeId: 'nabeul', day: '2026-05-01', note: '  Un bol bleu\u202e ' });
      await backend.notebook.saveVisit({ placeId: 'douz', day: '2026-12-26', note: 'Le festival' });
      expect(await backend.notebook.visits()).toEqual([
        { placeId: 'douz', day: '2026-12-26', note: 'Le festival' },
        { placeId: 'nabeul', day: '2026-05-01', note: 'Un bol bleu' },
      ]);
      await backend.notebook.removeVisit('douz');
      expect((await backend.notebook.visits()).map((v) => v.placeId)).toEqual(['nabeul']);
    });

    it('enregistre une sortie telle qu’on l’a réglée, puis ses changements, sans doublon', async () => {
      await join('Organisatrice');
      const outing = outingOf({ title: '' });
      await backend.outings.save(outing);
      await backend.outings.save(outing);
      expect((await backend.outings.list()).map(plain)).toEqual([plain(outing)]);
      const changed: Outing = {
        ...outing,
        title: 'La route de l’eau',
        day: '2027-02-06',
        startsAt: '07:30',
        from: 'sousse',
        stops: [outing.stops[2]!, outing.stops[0]!],
        people: [],
        pack: [{ ...outing.pack[1]!, done: true }],
        note: '',
      };
      await backend.outings.save(changed);
      expect((await backend.outings.list()).map(plain)).toEqual([plain(changed)]);
      await backend.outings.remove(outing.id);
      await backend.outings.remove(outing.id);
      expect(await backend.outings.list()).toEqual([]);
    });

    it('rend les sorties par date', async () => {
      await join('Prevoyante');
      for (const day of ['2027-03-01', '2027-01-10', '2027-02-20']) await backend.outings.save(outingOf({ day }));
      expect((await backend.outings.list()).map((o) => o.day)).toEqual(['2027-01-10', '2027-02-20', '2027-03-01']);
    });

    it('chacun ne voit que son carnet et ses sorties', async () => {
      await join('Karim');
      expect(await backend.outings.list()).toEqual([]);
      expect(await backend.notebook.saved()).toEqual([]);
      expect(await backend.notebook.visits()).toEqual([]);
      expect(await backend.suggestions.mine()).toEqual([]);
    });

    it('propose un lieu, sans doublon si l’envoi se répète, et peut le retirer', async () => {
      await as(karim);
      const id = newId();
      await backend.suggestions.send(id, suggestionOf({ name: '  Plage \n de Rimel ' }));
      await backend.suggestions.send(id, suggestionOf());
      const mine = await backend.suggestions.mine();
      expect(mine).toHaveLength(1);
      expect(mine[0]).toMatchObject({ id, ...suggestionOf(), status: 'received' });
      expect(new Date(mine[0]!.createdAt).toDateString()).toBe(new Date().toDateString());
      await backend.suggestions.withdraw(id);
      expect(await backend.suggestions.mine()).toEqual([]);
    });

    it('limite les propositions d’une journée', async () => {
      await join('Bavarde');
      for (let i = 0; i < LIMITS.suggestionsPerDay; i++) await backend.suggestions.send(newId(), suggestionOf());
      await refused(backend.suggestions.send(newId(), suggestionOf()), 'dailyLimit');
    });

    it('change de nom, mais jamais pour parler au nom de HKEYA', async () => {
      await as(karim);
      await backend.people.rename('  Karim   Ben Salah ');
      expect((await backend.people.me())!.name).toBe('Karim Ben Salah');
      await refused(backend.people.rename('Équipe HKEYA'), 'nameReserved');
      expect((await backend.people.me())!.name).toBe('Karim Ben Salah');
    });

    it('ce que l’appareil a de plus récent l’emporte à la reprise, le reste ne recule pas', async () => {
      const who = await join('Deuxtelephones');
      const shared = outingOf({ title: 'Du compte' });
      await backend.outings.save(shared);
      await backend.notebook.saveVisit({ placeId: 'douz', day: '2026-12-01', note: 'Du compte' });
      await backend.notebook.saveVisit({ placeId: 'nabeul', day: '2026-01-01', note: 'Ancienne' });
      await backend.auth.signOut();
      const old = new Date(Date.now() - 86_400_000).toISOString();
      await backend.outings.save({ ...shared, title: 'Vieille copie', updatedAt: old });
      await backend.notebook.saveVisit({ placeId: 'douz', day: '2026-02-01', note: 'Avant' });
      await backend.notebook.saveVisit({ placeId: 'nabeul', day: '2026-11-01', note: 'Récente' });
      await as(who);
      await backend.adopt();
      expect((await backend.outings.list()).map((o) => o.title)).toEqual(['Du compte']);
      expect(await backend.notebook.visits()).toEqual([
        { placeId: 'douz', day: '2026-12-01', note: 'Du compte' },
        { placeId: 'nabeul', day: '2026-11-01', note: 'Récente' },
      ]);
    });

    it('supprime le compte et tout ce qu’il contenait', async () => {
      const who = await join('Partante');
      await backend.outings.save(outingOf({ day: today() }));
      await backend.notebook.setSaved('douz', true);
      await backend.auth.deleteAccount();
      expect(await backend.auth.session()).toBeNull();
      expect(await backend.outings.list()).toEqual([]);
      await refused(backend.auth.signIn(who), 'credentials');
      await backend.auth.signUp(who);
      expect(await backend.outings.list()).toEqual([]);
      expect(await backend.notebook.saved()).toEqual([]);
    });

    it('sans compte, ne renomme et ne supprime rien', async () => {
      await backend.auth.signOut();
      await refused(backend.people.rename('Personne'), 'authRequired');
      await refused(backend.auth.deleteAccount(), 'authRequired');
    });

    it('efface tout ce que l’appareil garde', async () => {
      await backend.notebook.setSaved('douz', true);
      await backend.wipe();
      expect(await backend.auth.session()).toBeNull();
      expect(await backend.notebook.saved()).toEqual([]);
    });
  });
}
