import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/** Une valeur du trousseau tient en 2 048 octets, une session Supabase en compte souvent davantage : on la découpe. */
const CHUNK = 1800;
const INSTALLED = 'hkeya.installed';

const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const safe = (key: string) => key.replace(/[^\w.-]/g, '_');

/** « a:3 » : la valeur en cours est la version « a », en trois morceaux. */
const headOf = async (key: string) => {
  const [version, count] = ((await SecureStore.getItemAsync(key, options)) ?? '').split(':');
  return version && Number(count) ? { version, count: Number(count) } : null;
};
const part = (key: string, version: string, i: number) => `${key}.${version}${i}`;

async function erase(key: string, { version, count }: { version: string; count: number }) {
  for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(part(key, version, i), options);
}

async function remove(key: string) {
  const head = await headOf(key);
  await SecureStore.deleteItemAsync(key, options);
  if (head) await erase(key, head);
}

/**
 * Écrit la nouvelle version à côté de l'ancienne, puis bascule d'un seul geste. Une fermeture au milieu laisse
 * l'ancienne session en place, jamais une moitié de chaque.
 */
async function write(key: string, value: string) {
  const old = await headOf(key);
  const version = old?.version === 'a' ? 'b' : 'a';
  const count = Math.ceil(value.length / CHUNK);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(part(key, version, i), value.slice(i * CHUNK, (i + 1) * CHUNK), options);
  }
  await SecureStore.setItemAsync(key, `${version}:${count}`, options);
  if (old) await erase(key, old);
}

async function read(key: string): Promise<string | null> {
  const head = await headOf(key);
  if (!head) return null;
  const parts = await Promise.all(
    Array.from({ length: head.count }, (_, i) => SecureStore.getItemAsync(part(key, head.version, i), options)),
  );
  // Un morceau absent rend la session illisible : mieux vaut se reconnecter que planter.
  return parts.includes(null) ? null : parts.join('');
}

export function createSessionStorage() {
  /** Copie en mémoire. Pendant que le trousseau s'écrit, une lecture simultanée doit voir la nouvelle session, pas un vide. */
  const live = new Map<string, string | null>();
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const done = queue.then(task, task);
    queue = done.catch(() => undefined);
    return done;
  };

  /** Sur iOS le trousseau survit à la désinstallation. Une réinstallation repart déconnectée : on efface l'héritage, une seule fois. */
  const inherited = new Map<string, Promise<void>>();
  const forgetInherited = (key: string) => {
    let done = inherited.get(key);
    if (!done) {
      const mark = `${INSTALLED}.${key}`;
      done = AsyncStorage.getItem(mark).then(async (known) => {
        if (known) return;
        await remove(key);
        await AsyncStorage.setItem(mark, '1');
      });
      inherited.set(key, done);
    }
    return done;
  };

  return {
    async getItem(rawKey: string): Promise<string | null> {
      const key = safe(rawKey);
      if (live.has(key)) return live.get(key)!;
      const value = await inTurn(async () => {
        await forgetInherited(key);
        return read(key);
      });
      // Une écriture a pu arriver pendant la lecture : c'est elle qui fait foi.
      if (!live.has(key)) live.set(key, value);
      return live.get(key)!;
    },
    setItem(rawKey: string, value: string): Promise<void> {
      const key = safe(rawKey);
      live.set(key, value);
      return inTurn(async () => {
        await forgetInherited(key);
        await write(key, value);
      });
    },
    removeItem(rawKey: string): Promise<void> {
      const key = safe(rawKey);
      live.set(key, null);
      return inTurn(() => remove(key));
    },
  };
}

/** Jetons de session dans le trousseau iOS et le Keystore Android, jamais dans le stockage ordinaire. */
export const sessionStorage = createSessionStorage();
