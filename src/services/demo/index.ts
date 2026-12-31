import * as Crypto from 'expo-crypto';

import { oneLine } from '@/lib/clean';
import { newId } from '@/lib/id';
import { isReservedName } from '@/lib/search';

import { AppError } from '../errors';
import { localGateways } from '../local/gateways';
import { countOf, emptySpace, GUEST, LocalStore, type LocalState, mergeSpaces, spaceIn } from '../local/store';
import type { Backend, Session } from '../ports';

/**
 * Adaptateur de démonstration. Il exécute les vraies règles du produit et garde ce que la personne crée sur cet appareil.
 * Il n'envoie rien et ne prétend jamais le contraire.
 */
export function createDemoBackend(store = new LocalStore()): Backend {
  const listeners = new Set<(session: Session | null) => void>();
  let offline = false;
  const guard = () => {
    if (offline) throw new AppError('network');
  };

  const hash = (salt: string, password: string) =>
    Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

  const sessionOf = (state: LocalState): Session | null => {
    const user = state.users.find((u) => u.id === state.session);
    return user ? { userId: user.id, email: user.email } : null;
  };
  const announce = async () => {
    const session = sessionOf(await store.read());
    listeners.forEach((l) => l(session));
  };
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

  return {
    kind: 'demo',
    ping: async () => guard(),
    ...localGateways(store, (state) => state.session ?? GUEST, guard),

    auth: {
      session: async () => sessionOf(await store.read()),
      onChange(listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      async signUp({ name, email, password }) {
        guard();
        if (isReservedName(name)) throw new AppError('nameReserved');
        const state = await store.read();
        if (state.users.some((u) => same(u.email, email))) throw new AppError('emailTaken');
        const salt = newId();
        const user = {
          id: newId(),
          email: email.trim().toLowerCase(),
          salt,
          hash: await hash(salt, password),
          name: oneLine(name),
        };
        await store.write((s) => {
          s.users.push(user);
          s.session = user.id;
        });
        await announce();
        return 'signedIn';
      },
      async signIn({ email, password }) {
        guard();
        const user = (await store.read()).users.find((u) => same(u.email, email));
        if (!user || user.hash !== (await hash(user.salt, password))) throw new AppError('credentials');
        await store.write((s) => {
          s.session = user.id;
          s.recovering = null;
        });
        await announce();
      },
      async signOut() {
        await store.write((s) => {
          s.session = null;
        });
        await announce();
      },
      async requestPasswordReset(email) {
        guard();
        await store.write((s) => {
          s.recovering = s.users.find((u) => same(u.email, email))?.id ?? null;
        });
        return 'demo';
      },
      acceptLink: async () => null,
      async setPassword(password) {
        guard();
        const state = await store.read();
        const id = state.session ?? state.recovering;
        const user = state.users.find((u) => u.id === id);
        if (!user) throw new AppError('linkExpired');
        const salt = newId();
        const next = await hash(salt, password);
        await store.write((s) => {
          Object.assign(
            s.users.find((u) => u.id === id)!,
            { salt, hash: next },
          );
          s.session = user.id;
          s.recovering = null;
        });
        await announce();
      },
      async deleteAccount() {
        guard();
        await store.write((s) => {
          const id = s.session;
          if (!id) throw new AppError('authRequired');
          s.users = s.users.filter((u) => u.id !== id);
          delete s.spaces[id];
          s.session = null;
        });
        await announce();
      },
    },

    people: {
      async me() {
        const state = await store.read();
        const user = state.users.find((u) => u.id === state.session);
        return user ? { id: user.id, email: user.email, name: user.name } : null;
      },
      async rename(name) {
        guard();
        if (isReservedName(name)) throw new AppError('nameReserved');
        await store.write((s) => {
          const user = s.users.find((u) => u.id === s.session);
          if (!user) throw new AppError('authRequired');
          user.name = oneLine(name);
        });
      },
    },

    adopt: () =>
      store.write((s) => {
        const guest = s.spaces[GUEST];
        if (!s.session || !guest) return 0;
        const count = countOf(guest);
        s.spaces[s.session] = mergeSpaces(spaceIn(s, s.session), guest);
        s.spaces[GUEST] = emptySpace();
        return count;
      }),

    async wipe() {
      await store.wipe();
      offline = false;
      await announce();
    },

    demo: {
      offline: () => offline,
      setOffline: (on) => {
        offline = on;
      },
    },
  };
}
