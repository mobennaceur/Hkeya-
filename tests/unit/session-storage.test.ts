import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { createSessionStorage } from '@/services/supabase/sessionStorage';

/** Trousseau factice, avec la lenteur d'un vrai : c'est entre deux écritures que les défauts apparaissent. */
const mockVault = new Map<string, string>();
const mockDelay = { ms: 0 };
jest.mock('expo-secure-store', () => {
  const slow = () => new Promise((resolve) => setTimeout(resolve, mockDelay.ms));
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    getItemAsync: async (key: string) => (await slow(), mockVault.get(key) ?? null),
    setItemAsync: async (key: string, value: string) => {
      await slow();
      if (value.length > 2048) throw new Error('trop long pour le trousseau');
      mockVault.set(key, value);
    },
    deleteItemAsync: async (key: string) => (await slow(), void mockVault.delete(key)),
  };
});

const KEY = 'sb-projet-auth-token';
const long = (mark: string) => mark.repeat(5000);

beforeEach(async () => {
  mockVault.clear();
  mockDelay.ms = 0;
  await AsyncStorage.clear();
});

describe('session dans le trousseau', () => {
  it('dès la première ouverture, garde la session d’une lecture à l’autre et après un redémarrage', async () => {
    const first = createSessionStorage();
    expect(await first.getItem(KEY)).toBeNull();
    await first.setItem(KEY, long('x'));
    expect(await first.getItem(KEY)).toBe(long('x'));
    expect(await first.getItem(KEY)).toBe(long('x'));
    expect(await createSessionStorage().getItem(KEY)).toBe(long('x'));
  });

  it('après une réinstallation, oublie la session que le trousseau avait gardée', async () => {
    await createSessionStorage().setItem(KEY, long('x'));
    await AsyncStorage.clear();
    const reinstalled = createSessionStorage();
    expect(await reinstalled.getItem(KEY)).toBeNull();
    expect(mockVault.size).toBe(0);
    await reinstalled.setItem(KEY, long('y'));
    expect(await createSessionStorage().getItem(KEY)).toBe(long('y'));
  });

  it('ne montre jamais un vide pendant que le jeton se renouvelle', async () => {
    const storage = createSessionStorage();
    await storage.setItem(KEY, long('1'));
    mockDelay.ms = 2;
    const writing = storage.setItem(KEY, long('2'));
    for (let i = 0; i < 20; i++) {
      expect(await storage.getItem(KEY)).toBe(long('2'));
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    await writing;
    mockDelay.ms = 0;
    expect(await createSessionStorage().getItem(KEY)).toBe(long('2'));
    // L'ancienne version a disparu : la nouvelle et son en-tête, rien de plus.
    expect(mockVault.size).toBe(Math.ceil(5000 / 1800) + 1);
  });

  it('une fermeture au milieu d’une écriture laisse la session précédente', async () => {
    await createSessionStorage().setItem(KEY, long('1'));
    const { setItemAsync } = jest.requireMock('expo-secure-store');
    // Deux morceaux écrits, puis l'application se ferme : l'en-tête n'a pas basculé.
    await setItemAsync(`${KEY}.b0`, 'moitié');
    await setItemAsync(`${KEY}.b1`, 'moitié');
    expect(await createSessionStorage().getItem(KEY)).toBe(long('1'));
  });

  it('efface tout à la déconnexion', async () => {
    const storage = createSessionStorage();
    await storage.setItem(KEY, long('x'));
    await storage.removeItem(KEY);
    expect(await storage.getItem(KEY)).toBeNull();
    expect(mockVault.size).toBe(0);
  });

  it('avec le vrai client Supabase, le compte reste ouvert après l’inscription', async () => {
    const user = { id: '00000000-0000-4000-8000-000000000001', email: 'leila@exemple.tn', aud: 'authenticated' };
    const token = [{ alg: 'HS256' }, { sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }, 'signature']
      .map((x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url'))
      .join('.');
    const supabase = createClient('http://localhost', 'cle-publique', {
      auth: { storage: createSessionStorage(), autoRefreshToken: false, persistSession: true, flowType: 'pkce' },
      global: {
        fetch: async () =>
          new Response(
            JSON.stringify({
              access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user,
            }),
            { headers: { 'content-type': 'application/json' } },
          ), // prettier-ignore
      },
    });
    await supabase.auth.signInWithPassword({ email: user.email, password: 'couscous1' });
    for (let i = 0; i < 3; i++) expect((await supabase.auth.getSession()).data.session?.user.id).toBe(user.id);
  });
});
