import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Backend, Session } from '@/services/ports';

/**
 * Le cas du tunnel : l'application s'ouvre sans réseau, avec un jeton périmé. Supabase attendrait de le renouveler, puis
 * dirait « personne ». La personne doit pourtant retrouver son compte et les copies gardées sur l'appareil.
 */
const mockVault = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => mockVault.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockVault.set(key, value),
  deleteItemAsync: async (key: string) => void mockVault.delete(key),
}));

const leila = { id: '00000000-0000-4000-8000-000000000001', email: 'leila@exemple.tn', aud: 'authenticated' };
const karim = { id: '00000000-0000-4000-8000-000000000002', email: 'karim@exemple.tn', aud: 'authenticated' };
type User = typeof leila;
const now = () => Math.floor(Date.now() / 1000);
const HOUR = 3600;
const jwt = (user: User, exp: number) =>
  [{ alg: 'HS256' }, { sub: user.id, exp }, 'signature']
    .map((x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'))
    .join('.');
const session = (user: User, exp: number) => ({
  access_token: jwt(user, exp), refresh_token: `r-${user.email}`, token_type: 'bearer', expires_in: HOUR, expires_at: exp, user,
}); // prettier-ignore

const network = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const answer = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const realFetch = globalThis.fetch;
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
/** Laisse avancer l'horloge pendant une demande : la bibliothèque dort entre deux essais. */
async function during<T>(request: Promise<T>, ms = 40_000): Promise<{ value?: T; error?: unknown; took: number }> {
  const start = Date.now();
  let took = 0;
  const outcome = request.then(
    (value) => ((took = Date.now() - start), { value }),
    (error: unknown) => ((took = Date.now() - start), { error }),
  );
  for (let i = 0; i < ms / 100 && !took; i++) await pass(100);
  return { ...(await outcome), took };
}

/** Ce que le serveur a reçu, et au nom de qui. */
const sent: { path: string; as: 'leila' | 'karim' | null; body: string }[] = [];
const unplugged = () => network.mockRejectedValue(new TypeError('Network request failed'));
/** Le serveur répond : il renouvelle Leila, sauf si son jeton est révoqué, et ouvre un compte à qui donne son mot de passe. */
const plugged = ({ revoked = false } = {}) =>
  network.mockImplementation(async (input, init) => {
    const path = String(input);
    const token = /^Bearer ([\w-]+\.[\w-]+)/.exec(new Headers(init?.headers).get('authorization') ?? '')?.[1];
    const sub = token && JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()).sub;
    const body = String(init?.body ?? '');
    sent.push({ path, as: sub === karim.id ? 'karim' : sub === leila.id ? 'leila' : null, body });
    if (path.includes('grant_type=refresh_token'))
      return revoked
        ? answer({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }, 400)
        : answer(session(leila, now() + HOUR));
    if (path.includes('grant_type=password'))
      return answer(session(body.includes(karim.email) ? karim : leila, now() + HOUR));
    return path.includes('/logout') ? answer(null, 204) : answer([]);
  });

/** Un nouveau démarrage de l'application : modules neufs, mémoire vide, même trousseau. */
function start({ online = true } = {}) {
  let backend!: Backend;
  let device!: (typeof import('@tanstack/react-query'))['onlineManager'];
  jest.isolateModules(() => {
    device = jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query').onlineManager;
    device.setOnline(online);
    const { createSupabaseBackend } = jest.requireActual<typeof import('@/services/supabase')>('@/services/supabase');
    backend = createSupabaseBackend('http://localhost', 'cle-publique');
  });
  const heard: (string | null)[] = [];
  backend.auth.onChange((s: Session | null) => heard.push(s?.email ?? null));
  return { backend, device, heard };
}
const enter = (backend: Backend, { email }: User) => during(backend.auth.signIn({ email, password: 'couscous1' }));

beforeEach(async () => {
  jest.useFakeTimers();
  // Hors connexion, la bibliothèque écrit chaque échec dans la console.
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockVault.clear();
  sent.length = 0;
  await AsyncStorage.clear();
  network.mockReset();
  globalThis.fetch = network as unknown as typeof fetch;
  // Leila a un compte ouvert, puis l'application se ferme et son jeton vieillit.
  const { backend } = start();
  network.mockResolvedValue(answer(session(leila, now() - 60)));
  await enter(backend, leila);
  // Fermée pour de bon : la minuterie de cette première ouverture ne renouvelle plus rien.
  jest.clearAllTimers();
  network.mockReset();
});
afterEach(() => jest.useRealTimers());
afterAll(() => {
  globalThis.fetch = realFetch;
  jest.restoreAllMocks();
});

it('sans réseau, le compte reste ouvert malgré un jeton périmé, même une minute plus tard', async () => {
  unplugged();
  const { backend, heard } = start({ online: false });
  expect(await backend.auth.session()).toEqual({ userId: leila.id, email: leila.email });
  await pass(60_000);
  // Aucun « personne » n'est arrivé entre-temps : il aurait fermé le compte et effacé les copies.
  expect(heard).toEqual([]);
  expect(await backend.auth.session()).toMatchObject({ email: leila.email });
});

it('sans réseau, une demande répond tout de suite que le réseau manque', async () => {
  unplugged();
  const { error, took } = await during(start({ online: false }).backend.people.me());
  expect(error).toMatchObject({ code: 'network' });
  expect(took).toBeLessThan(500);
});

it.each([
  ['le téléphone se sait hors réseau', false],
  ['le Wi-Fi est là, mais pas Internet', true],
])('se déconnecter déconnecte l’appareil tout de suite quand %s', async (_case, online) => {
  unplugged();
  const { backend, heard } = start({ online });
  await pass(500);
  // La bibliothèque essaierait de renouveler le jeton pendant une demi-minute.
  const { took } = await during(backend.auth.signOut());
  expect(took).toBeLessThan(500);
  expect(heard).toEqual([null]);
  expect(await start().backend.auth.session()).toBeNull();
});

it('se déconnecter prévient le serveur, avec le jeton qui s’en va', async () => {
  plugged();
  const { backend } = start();
  await enter(backend, karim);
  await during(backend.auth.signOut());
  await pass(1000);
  expect(sent.filter((s) => s.path.includes('/logout'))).toMatchObject([{ as: 'karim' }]);
  expect(sent.at(-1)!.path).toContain('scope=local');
});

it('après une déconnexion hors réseau, la personne suivante reste connectée au retour du réseau', async () => {
  unplugged();
  const { backend, device, heard } = start({ online: false });
  await pass(1000);
  await during(backend.auth.signOut());
  await pass(1500);
  plugged();
  device.setOnline(true);
  await enter(backend, karim);
  // Le renouvellement lancé pour Leila aboutit pendant ce temps : il ne doit ni la ramener, ni chasser Karim.
  await pass(60_000);
  expect(await backend.auth.session()).toMatchObject({ email: karim.email });
  expect(heard.at(-1)).toBe(karim.email);
  expect(heard.slice(1)).not.toContain(null);
});

it('la même personne qui revient reste connectée, même si son ancien jeton est refusé entre-temps', async () => {
  unplugged();
  const { backend, device, heard } = start({ online: false });
  await pass(4000);
  await during(backend.auth.signOut());
  plugged({ revoked: true });
  device.setOnline(true);
  await enter(backend, leila);
  await pass(60_000);
  expect(await backend.auth.session()).toMatchObject({ email: leila.email });
  expect(heard.at(-1)).toBe(leila.email);
});

it('une sortie de Leila en attente ne part jamais sur le compte de Karim', async () => {
  unplugged();
  // Wi-Fi sans Internet : le téléphone se croit connecté, et la demande attend le renouvellement du jeton.
  const { backend } = start();
  const outing = {
    id: '11111111-1111-4111-8111-111111111111', title: 'De Leila', day: '2027-01-02', startsAt: '09:00', from: 'tunis' as const,
    stops: [], people: [], pack: [], note: '', updatedAt: new Date().toISOString(),
  }; // prettier-ignore
  const outcome = (request: Promise<unknown>) =>
    request.then(
      () => 'envoyée',
      () => 'refusée',
    );
  const [sending, saving] = [outcome(backend.outings.save(outing)), outcome(backend.notebook.setSaved('douz', true))];
  await pass(500);
  await during(backend.auth.signOut());
  plugged();
  await enter(backend, karim);
  await pass(60_000);
  expect(await Promise.all([sending, saving])).toEqual(['refusée', 'refusée']);
  expect(sent.filter((s) => /save_outing|saves/.test(s.path))).toEqual([]);
});

it('un jeton révoqué par le serveur ferme bien le compte au retour du réseau', async () => {
  plugged({ revoked: true });
  const { backend, heard } = start();
  expect(await backend.auth.session()).toEqual({ userId: leila.id, email: leila.email });
  expect((await during(backend.people.me())).error).toBeDefined();
  expect(heard).toContain(null);
});
