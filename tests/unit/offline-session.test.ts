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

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'leila@exemple.tn', aud: 'authenticated' };
const now = () => Math.floor(Date.now() / 1000);
const jwt = (exp: number) =>
  [{ alg: 'HS256' }, { sub: user.id, exp }, 'signature']
    .map((x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'))
    .join('.');
const session = (exp: number) => ({
  access_token: jwt(exp),
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: exp,
  user,
});

const network = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const realFetch = globalThis.fetch;

/** Un nouveau démarrage de l'application : modules neufs, mémoire vide, même trousseau. */
function start({ online = true } = {}): { backend: Backend; heard: (Session | null)[] } {
  let backend!: Backend;
  jest.isolateModules(() => {
    jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query').onlineManager.setOnline(online);
    const { createSupabaseBackend } = jest.requireActual<typeof import('@/services/supabase')>('@/services/supabase');
    backend = createSupabaseBackend('http://localhost', 'cle-publique');
  });
  if (!online) network.mockRejectedValue(new TypeError('Network request failed'));
  const heard: (Session | null)[] = [];
  backend.auth.onChange((s) => heard.push(s));
  return { backend, heard };
}

beforeEach(async () => {
  // Hors connexion, la bibliothèque écrit chaque échec dans la console.
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockVault.clear();
  await AsyncStorage.clear();
  network.mockReset();
  globalThis.fetch = network as unknown as typeof fetch;
  // Un compte ouvert, puis l'application se ferme et le jeton vieillit.
  const { backend } = start();
  network.mockResolvedValue(answer(session(now() - 60)));
  await backend.auth.signIn({ email: user.email, password: 'couscous1' });
});
afterAll(() => {
  globalThis.fetch = realFetch;
  jest.restoreAllMocks();
});

it('sans réseau, le compte reste ouvert malgré un jeton périmé', async () => {
  const { backend, heard } = start({ online: false });
  expect(await backend.auth.session()).toEqual({ userId: user.id, email: user.email });
  await new Promise((resolve) => setTimeout(resolve, 400));
  // Aucun « personne » n'est arrivé entre-temps : il aurait fermé le compte et effacé les copies.
  expect(heard).not.toContain(null);
});

it('sans réseau, une demande répond tout de suite que le réseau manque', async () => {
  const { backend } = start({ online: false });
  const before = Date.now();
  await expect(backend.people.me()).rejects.toMatchObject({ code: 'network' });
  expect(Date.now() - before).toBeLessThan(500);
});

it('se déconnecter sans réseau déconnecte l’appareil', async () => {
  const { backend, heard } = start({ online: false });
  const before = Date.now();
  await backend.auth.signOut();
  // Tout de suite : la bibliothèque essaierait de renouveler le jeton pendant une demi-minute.
  expect(Date.now() - before).toBeLessThan(1000);
  expect(heard).toContain(null);
  expect(await start().backend.auth.session()).toBeNull();
});

it('un jeton révoqué par le serveur ferme bien le compte au retour du réseau', async () => {
  network.mockResolvedValue(
    answer({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token: Refresh Token Not Found' }, 400),
  );
  const { backend, heard } = start();
  expect(await backend.auth.session()).toEqual({ userId: user.id, email: user.email });
  await expect(backend.people.me()).rejects.toBeDefined();
  expect(heard).toContain(null);
});
