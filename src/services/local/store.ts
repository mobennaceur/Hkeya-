import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Outing, Suggestion, Visit } from '@/lib/domain';

/** Ce qu'une personne garde dans HKEYA. */
export interface Space {
  saved: string[];
  visits: Visit[];
  outings: Outing[];
  suggestions: Suggestion[];
}

export interface LocalUser {
  id: string;
  email: string;
  salt: string;
  hash: string;
  name: string;
}

export interface LocalState {
  version: 2;
  /** Compte ouvert, en démonstration seulement. */
  session: string | null;
  /** Compte dont le mot de passe peut être changé après « mot de passe oublié ». */
  recovering: string | null;
  users: LocalUser[];
  spaces: Record<string, Space>;
}

export const LOCAL_KEY = 'hkeya.local.v2';
/** Espace de la personne qui n'a pas de compte. */
export const GUEST = 'guest';
/** Clés d'une version antérieure, qui ne servent plus à rien. */
const OLD_KEYS = ['hkeya.demo.v1', 'hkeya.drafts', 'hkeya.progress', 'hkeya.listening'];

export const emptySpace = (): Space => ({ saved: [], visits: [], outings: [], suggestions: [] });
const empty = (): LocalState => ({ version: 2, session: null, recovering: null, users: [], spaces: {} });

/** Petite base locale : tout en mémoire, recopié sur l'appareil après chaque changement, dans l'ordre. */
export class LocalStore {
  private state: LocalState | null = null;
  private loading: Promise<LocalState> | null = null;
  private writing: Promise<void> = Promise.resolve();

  async read(): Promise<LocalState> {
    if (this.state) return this.state;
    this.loading ??= AsyncStorage.getItem(LOCAL_KEY).then((raw) => {
      let state = empty();
      if (raw) {
        try {
          const saved = JSON.parse(raw) as LocalState;
          if (saved.version === 2) state = { ...state, ...saved };
        } catch {
          // Fichier illisible : on repart de zéro plutôt que de bloquer l'application.
        }
      } else void AsyncStorage.multiRemove(OLD_KEYS).catch(() => undefined);
      this.state = state;
      return state;
    });
    return this.loading;
  }

  async write<T>(change: (state: LocalState) => T): Promise<T> {
    const state = await this.read();
    const result = change(state);
    const snapshot = JSON.stringify(state);
    this.writing = this.writing.catch(() => undefined).then(() => AsyncStorage.setItem(LOCAL_KEY, snapshot));
    await this.writing;
    return result;
  }

  async wipe(): Promise<void> {
    // Laisse entrer dans la file les écritures déjà demandées : arrivées après l'effacement, elles ressusciteraient le contenu.
    await this.read();
    await this.writing.catch(() => undefined);
    this.state = empty();
    this.loading = null;
    await AsyncStorage.removeItem(LOCAL_KEY);
  }
}

export const spaceIn = (state: LocalState, owner: string): Space => (state.spaces[owner] ??= emptySpace());

/** Réunit deux espaces. En cas de doublon, la version la plus récente reste. */
export function mergeSpaces(into: Space, from: Space): Space {
  const outings = new Map(into.outings.map((o) => [o.id, o]));
  for (const o of from.outings) {
    const known = outings.get(o.id);
    if (!known || known.updatedAt < o.updatedAt) outings.set(o.id, o);
  }
  const visits = new Map(into.visits.map((v) => [v.placeId, v]));
  for (const v of from.visits) {
    const known = visits.get(v.placeId);
    if (!known || known.day < v.day) visits.set(v.placeId, v);
  }
  return {
    saved: [...new Set([...from.saved, ...into.saved])],
    visits: [...visits.values()],
    outings: [...outings.values()],
    suggestions: [...into.suggestions, ...from.suggestions.filter((s) => !into.suggestions.some((x) => x.id === s.id))],
  };
}

export const countOf = (space: Space) =>
  space.saved.length + space.visits.length + space.outings.length + space.suggestions.length;
