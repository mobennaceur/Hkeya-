import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { sameAccount } from '@/features/auth/session';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';
import { useClock } from '@/lib/useClock';
import { backend, type StoryFilters, type StoryPatch } from '@/services';
import { isAppError } from '@/services/errors';
import { keys } from '@/services/query';

type Cached = Story | readonly Story[] | { readonly pages: { readonly items: readonly Story[] }[] } | null | undefined;

const isList = (data: Cached): data is readonly Story[] => Array.isArray(data);
const flat = (data: Cached): readonly Story[] =>
  !data ? [] : isList(data) ? data : 'pages' in data ? data.pages.flatMap((p) => p.items) : [data];

/** Copie d'une histoire déjà reçue, quelle que soit la liste d'où elle vient. Elle sert à l'ouverture, et quand le réseau manque. */
const cachedStory = (client: QueryClient, id: string): Story | undefined =>
  [keys.stories, keys.mine]
    .flatMap((queryKey) => client.getQueriesData<Cached>({ queryKey }))
    .flatMap(([, data]) => flat(data))
    .find((s) => s.id === id);

/** Retire les filtres vides pour que deux recherches identiques partagent le même cache. */
const compact = (filters: StoryFilters): StoryFilters =>
  Object.fromEntries(
    Object.entries(filters).filter(
      ([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length),
    ),
  );

export function useStories(filters: StoryFilters, enabled = true) {
  const wanted = compact(filters);
  const query = useInfiniteQuery({
    queryKey: keys.list(wanted),
    queryFn: ({ pageParam }) => backend.stories.list(wanted, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    placeholderData: keepPreviousData,
    enabled,
  });
  // Triée par mercis, une histoire peut descendre pendant qu'on fait défiler, et revenir à la page suivante : on ne la montre qu'une fois.
  const all = query.data?.pages.flatMap((p) => p.items) ?? [];
  return { ...query, stories: [...new Map(all.map((s) => [s.id, s])).values()] };
}

export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function useStoryOfTheDay() {
  const { storyLang: lang } = useI18n();
  const day = useClock(localDay);
  return useQuery({
    queryKey: keys.today(day, lang),
    queryFn: () => backend.stories.ofTheDay(day, lang),
    staleTime: 3_600_000,
  });
}

export function useStory(id: string) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: keys.story(id),
    queryFn: () => backend.stories.byId(id),
    // Une histoire peut être retirée à tout moment : on revérifie à chaque ouverture, sans faire attendre.
    refetchOnMount: 'always',
    // La fiche s'affiche tout de suite si l'histoire vient d'une liste déjà chargée.
    placeholderData: () => cachedStory(client, id),
  });
  const data = query.data ?? (isAppError(query.error, 'network') ? cachedStory(client, id) : undefined);
  return { ...query, data };
}

/** Histoires d'un mur ou d'une liste gardée. Sans réseau, celles qu'on a déjà reçues suffisent à la montrer. */
export function useStoriesByIds(ids: readonly string[]) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: keys.byIds(ids),
    queryFn: () => backend.stories.byIds(ids),
    placeholderData: keepPreviousData,
  });
  const known = query.data ?? (query.isError ? ids.flatMap((id) => cachedStory(client, id) ?? []) : undefined);
  return { ...query, data: known?.length || !query.isError ? known : undefined };
}

export function useMyStories(enabled: boolean) {
  return useQuery({ queryKey: keys.mine, queryFn: () => backend.stories.mine(), enabled });
}

/** Après une publication, une modification ou une suppression : toutes les listes se remettent à jour. */
export function useRefreshStories() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: keys.stories }),
      client.invalidateQueries({ queryKey: keys.mine }),
      client.invalidateQueries({ queryKey: keys.profile }),
      client.invalidateQueries({ queryKey: keys.tellers }),
    ]);
}

export function useUpdateStory(id: string) {
  const client = useQueryClient();
  const refresh = useRefreshStories();
  return useMutation({
    mutationFn: (patch: StoryPatch) => backend.stories.update(id, patch),
    onMutate: sameAccount,
    onSuccess: (story, _patch, still) => {
      if (still()) client.setQueryData(keys.story(id), story);
      void refresh();
    },
  });
}

/** `done` part avant la remise à jour des listes : celle-ci peut faire disparaître l'écran, et le message avec lui. */
export function useRemoveStory(done: () => void) {
  const refresh = useRefreshStories();
  return useMutation({
    mutationFn: (id: string) => backend.stories.remove(id),
    onSuccess: () => {
      done();
      void refresh();
    },
  });
}
