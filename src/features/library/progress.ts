import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isMember, sameAccount, useIsMember, useSession } from '@/features/auth/session';
import { useStoriesByIds } from '@/features/stories/queries';
import type { Progress, Story } from '@/lib/domain';
import { mergeProgress } from '@/lib/progress';
import { backend } from '@/services';
import { keys, queryClient } from '@/services/query';

/** On écoute sans compte : le mur du visiteur vit sur l'appareil, puis rejoint son compte à la première connexion. */
interface GuestProgress {
  entries: readonly Progress[];
}
export const GUEST_PROGRESS_KEY = 'hkeya.progress';
export const useGuestProgress = create<GuestProgress>()(
  persist((): GuestProgress => ({ entries: [] }), {
    name: GUEST_PROGRESS_KEY,
    version: 1,
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** Écoutes d'un compte que le serveur n'a pas encore confirmées. Elles survivent à une coupure et à la fermeture de l'application. */
interface Unsent {
  userId: string | null;
  entries: readonly Progress[];
}
export const UNSENT_KEY = 'hkeya.unsent';
export const useUnsent = create<Unsent>()(
  persist((): Unsent => ({ userId: null, entries: [] }), {
    name: UNSENT_KEY,
    version: 1,
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

const keep = (userId: string, entries: readonly Progress[]) =>
  useUnsent.setState((s) => ({ userId, entries: mergeProgress(s.userId === userId ? s.entries : [], entries) }));

const progressQuery = { queryKey: keys.progress, queryFn: () => backend.library.progress() };

let sending = false;

/** Envoie ce qui attend. Un seul envoi à la fois ; ce qui arrive entre-temps part juste après. */
export async function sendProgress(): Promise<void> {
  const { userId, entries } = useUnsent.getState();
  if (sending || !userId || !entries.length || userId !== useSession.getState().session?.userId) return;
  sending = true;
  const still = sameAccount();
  try {
    await backend.library.saveProgress(entries, userId);
  } catch {
    // Pas de réseau : l'écoute continue. Le prochain envoi, ou le retour du réseau, rattrapera celui-ci.
    return;
  } finally {
    sending = false;
  }
  // Une autre personne a pris le téléphone pendant l'envoi : la réponse ne la concerne pas, sa propre file attend.
  if (!still()) return sendProgress();
  // Le compte a tout reçu. La copie locale ne s'efface qu'une fois sa liste à jour : sinon un carreau clignoterait.
  await queryClient.cancelQueries({ queryKey: keys.progress });
  const known = queryClient.getQueryData<readonly Progress[]>(keys.progress);
  if (known) queryClient.setQueryData(keys.progress, mergeProgress(known, entries));
  else await queryClient.fetchQuery(progressQuery).catch(() => undefined);
  useUnsent.setState((s) => ({ entries: s.entries.filter((e) => !entries.includes(e)) }));
  await sendProgress();
}

onlineManager.subscribe((online) => {
  if (online) void sendProgress();
});
/** Rien de personnel ne reste sur l'appareil sans compte ouvert. */
const dropUnsent = () => useUnsent.setState({ userId: null, entries: [] });
useUnsent.persist.onFinishHydration(() => {
  // Relue après la session, la file d'un compte fermé entre-temps n'a plus personne à qui revenir.
  if (useSession.getState().status === 'guest') dropUnsent();
  else void sendProgress();
});

/** Enregistre où en est l'écoute. Appelé par le lecteur : à la pause, toutes les dix secondes et à la fin. */
export async function saveProgress(entry: Progress): Promise<void> {
  const userId = useSession.getState().session?.userId;
  if (!userId) {
    useGuestProgress.setState((s) => ({ entries: mergeProgress(s.entries, [entry]) }));
    return;
  }
  keep(userId, [entry]);
  await sendProgress();
}

useSession.subscribe((now, before) => {
  const userId = now.session?.userId;
  if (now.status === before.status && userId === before.session?.userId) return;
  if (!userId) {
    if (now.status === 'guest') dropUnsent();
    return;
  }
  // À la connexion, les carreaux posés sans compte passent sur le compte et quittent l'appareil.
  const { entries } = useGuestProgress.getState();
  if (entries.length) {
    keep(userId, entries);
    useGuestProgress.setState({ entries: [] });
  }
  void sendProgress();
});

const NONE: readonly Progress[] = [];

export function useProgress(): readonly Progress[] {
  const userId = useSession((s) => s.session?.userId);
  const guest = useGuestProgress((s) => s.entries);
  const unsent = useUnsent((s) => (s.userId === userId ? s.entries : NONE));
  const query = useQuery({ ...progressQuery, enabled: !!userId });
  if (!userId) return guest;
  return unsent.length ? mergeProgress(query.data ?? NONE, unsent) : (query.data ?? NONE);
}

export const useStoryProgress = (id: string): Progress | undefined => useProgress().find((p) => p.storyId === id);

/** Même chose hors d'un écran, pour le lecteur. */
export const progressOf = (id: string): Progress | undefined =>
  (isMember()
    ? mergeProgress(queryClient.getQueryData<readonly Progress[]>(keys.progress) ?? NONE, useUnsent.getState().entries)
    : useGuestProgress.getState().entries
  ).find((p) => p.storyId === id);

/** Part écoutée, de 0 à 1. Une histoire finie garde son carreau entier. */
export const shareOf = (progress: Progress | undefined, durationMs: number): number =>
  !progress ? 0 : progress.completedAt ? 1 : Math.min(0.99, progress.positionMs / Math.max(1, durationMs));

const START_MS = 3000;

/** Où reprendre : zéro pour une histoire finie ou à peine commencée. */
export const resumeMsOf = (progress: Progress | undefined): number =>
  progress && !progress.completedAt && progress.positionMs > START_MS ? progress.positionMs : 0;

export function useWall() {
  const progress = useProgress();
  const done = progress.filter((p) => p.completedAt).sort((a, b) => a.completedAt!.localeCompare(b.completedAt!));
  const started = progress.filter((p) => resumeMsOf(p) > 0);
  const query = useStoriesByIds([...done, ...started].map((p) => p.storyId).sort());
  const find = (id: string): Story | undefined => query.data?.find((s) => s.id === id);
  return {
    ...query,
    count: done.length,
    tiles: done.flatMap((p) => find(p.storyId) ?? []),
    inProgress: started.flatMap((p) => {
      const story = find(p.storyId);
      return story ? [{ story, share: shareOf(p, story.durationMs), leftMs: story.durationMs - p.positionMs }] : [];
    }),
  };
}

const marked = (list: readonly string[], id: string, on: boolean): readonly string[] => {
  const others = list.filter((x) => x !== id);
  return on ? [id, ...others] : others;
};

/** Garder, remercier, suivre : l'écran réagit tout de suite, et revient en arrière si le serveur refuse. */
export function useMark(key: readonly string[], write: (id: string, on: boolean) => Promise<void>, after?: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => write(id, on),
    onMutate: async ({ id, on }) => {
      const still = sameAccount();
      await client.cancelQueries({ queryKey: key });
      const known = client.getQueryData(key) !== undefined;
      if (still()) client.setQueryData<readonly string[]>(key, (list = []) => marked(list, id, on));
      return { known, still };
    },
    // Aucune de ces fonctions n'attend le serveur : la personne n'apprendrait un refus qu'après plusieurs essais de lecture.
    onError: (_error, { id, on }, context) => {
      if (!context?.still()) return;
      // Seul le geste refusé se défait : un autre, fait juste après, a pu aboutir.
      if (context.known) client.setQueryData<readonly string[]>(key, (list = []) => marked(list, id, !on));
      // Liste jamais reçue : il n'y a rien à remettre, on efface la réponse supposée.
      else void client.resetQueries({ queryKey: key, exact: true });
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context?.still()) return;
      after?.();
      void client.invalidateQueries({ queryKey: key });
    },
  });
}

function useIds(key: readonly string[], read: () => Promise<readonly string[]>) {
  return useQuery({ queryKey: key, queryFn: read, enabled: useIsMember() }).data ?? [];
}

export const useSavedIds = () => useIds(keys.saved, () => backend.library.savedIds());
export const useThankedIds = () => useIds(keys.thanked, () => backend.library.thankedIds());
export const useSetSaved = () => useMark(keys.saved, (id, on) => backend.library.setSaved(id, on));
export function useSetThanked() {
  const client = useQueryClient();
  return useMark(
    keys.thanked,
    (id, on) => backend.library.setThanked(id, on),
    () => void client.invalidateQueries({ queryKey: keys.stories }),
  );
}
