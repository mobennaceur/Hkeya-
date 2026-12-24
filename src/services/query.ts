import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, MutationCache, type MutationMeta, onlineManager, QueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { AppState, Platform } from 'react-native';

import { isAppError } from './errors';

/** Clés de cache. Tout ce qui dépend de la personne commence par `me` : une déconnexion les efface d'un bloc. */
export const keys = {
  stories: ['stories'] as const,
  list: (filters: object) => ['stories', 'list', filters] as const,
  today: (day: string, lang: string) => ['stories', 'today', day, lang] as const,
  story: (id: string) => ['stories', 'one', id] as const,
  /** Listes dont la clé porte des identifiants : celle d'un mur dit ce qu'une personne a écouté. */
  picks: ['stories', 'ids'] as const,
  byIds: (ids: readonly string[]) => ['stories', 'ids', ids] as const,
  tellers: ['tellers'] as const,
  teller: (id: string) => ['tellers', id] as const,
  me: ['me'] as const,
  profile: ['me', 'profile'] as const,
  mine: ['me', 'stories'] as const,
  saved: ['me', 'saved'] as const,
  thanked: ['me', 'thanked'] as const,
  /** Identifiants des personnes suivies, puis leurs fiches. */
  following: ['me', 'following'] as const,
  followed: ['me', 'followed'] as const,
  blocked: ['me', 'blocked'] as const,
  progress: ['me', 'progress'] as const,
  inbox: ['me', 'inbox'] as const,
  inboxSettings: ['me', 'inbox', 'settings'] as const,
  server: ['server'] as const,
};

const RETRIABLE = 2;

/** Ce que l'interface dit d'une écriture refusée. Elle se branche ici : ce module n'affiche rien lui-même. */
type Explain = (error: unknown, meta: MutationMeta | undefined, input: unknown) => void;
let explain: Explain | null = null;
export function onRefusal(next: Explain): () => void {
  explain = next;
  return () => {
    explain = null;
  };
}

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, input, _context, mutation) => explain?.(error, mutation.meta, input),
  }),
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 7 * 86_400_000,
      // Seule une panne de réseau mérite un nouvel essai : une histoire supprimée le restera.
      retry: (count, error) => isAppError(error, 'network') && count < RETRIABLE,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      // Toujours tenter : hors connexion, on veut une explication à l'écran, pas une attente sans fin.
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { retry: false, networkMode: 'always' },
  },
});

/** Tout le reste ne vit qu'en mémoire : un lien de connexion, par exemple, n'a rien à faire sur le disque. */
const ON_DISK = ['stories', 'tellers', 'me'];
/** Données personnelles gardées en mémoire seulement : adresse, notifications, personnes bloquées. */
const MEMORY_ONLY = ['profile', 'inbox', 'blocked'];
export const isPersistable = (key: readonly unknown[]) =>
  ON_DISK.includes(String(key[0])) && !(key[0] === 'me' && MEMORY_ONLY.includes(String(key[1])));

/** Dernières réponses gardées sur l'appareil : l'application s'ouvre avec du contenu, même dans un tunnel. */
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'hkeya.cache', throttleTime: 2000 });

/** Branche TanStack Query sur l'état réel du réseau et du premier plan. Renvoie de quoi se débrancher. */
export function connectQueryToDevice(): () => void {
  onlineManager.setEventListener((setOnline) => {
    Network.getNetworkStateAsync()
      .then((state) => setOnline(state.isConnected !== false))
      .catch(() => undefined);
    const subscription = Network.addNetworkStateListener((state) => setOnline(state.isConnected !== false));
    return () => subscription.remove();
  });
  const subscription = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') focusManager.setFocused(state === 'active');
  });
  return () => subscription.remove();
}
