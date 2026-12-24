import { createClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { AppState, Platform } from 'react-native';

import { LIMITS, type Me } from '@/lib/domain';

import { readCursor, writeCursor } from '../cursor';
import { AppError, isAppError } from '../errors';
import { type Backend, formOf, type Session, type StoryPatch } from '../ports';
import { recordings } from '../recordings';

import { requireNetwork, toAppError, unwrap } from './errors';
import { audioPaths, type InboxRow, type StoryRow, type TellerRow, toInboxItem, toStory, toSummary } from './rows';
import { sessionStorage } from './sessionStorage';

const BUCKET = 'stories';
const STORAGE_KEY = 'hkeya.session';
/** Une adresse d'écoute vaut une heure : assez pour une histoire et ses pauses. Une adresse déjà donnée ne se reprend pas. */
const AUDIO_TTL_S = 3600;

/** Lignes par demande. Supabase en rend mille au plus, sans dire qu'il en manque : une longue liste se lit page après page. */
const ROWS = 200;
const chunks = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

const LENGTHS = { short: [null, 59_999], medium: [60_000, 300_000], long: [300_001, null] } as const;

/** Ce que les essais remplacent : le trousseau et le réseau. Tout le reste est identique à l'application. */
interface Wiring {
  storage?: Pick<typeof sessionStorage, 'getItem' | 'setItem' | 'removeItem'>;
  fetch?: typeof fetch;
}

export function createSupabaseBackend(
  url: string,
  publishableKey: string,
  { storage = sessionStorage, fetch }: Wiring = {},
): Backend {
  const supabase = createClient(url, publishableKey, {
    auth: {
      storage,
      storageKey: STORAGE_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
    global: { fetch },
  });

  if (Platform.OS !== 'web') {
    // Le jeton ne se renouvelle que lorsque l'application est au premier plan.
    AppState.addEventListener('change', (state) =>
      state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(),
    );
  }

  /** Adresses de retour des e-mails. À déclarer dans Supabase > Authentication > URL Configuration. La version web peut vivre dans un sous-dossier. */
  const folder = Platform.OS === 'web' ? `${process.env.EXPO_BASE_URL ?? ''}/` : '';
  const confirmUrl = Linking.createURL(`${folder}auth/callback`);
  const recoveryUrl = Linking.createURL(`${folder}auth/recovery`);

  const currentSession = async (): Promise<Session | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw toAppError(error);
    const user = data.session?.user;
    return user ? { userId: user.id, email: user.email ?? '' } : null;
  };
  /** Ce que l'appareil garde de la session, lu sans attendre le réseau. */
  const kept = async (): Promise<{ user?: { id?: string; email?: string }; access_token?: string }> => {
    try {
      return JSON.parse((await storage.getItem(STORAGE_KEY)) ?? '{}');
    } catch {
      return {};
    }
  };
  /**
   * Personne gardée sur l'appareil. Elle suffit pour ouvrir l'application dans un tunnel, avec un jeton périmé.
   * Aucun droit n'en découle : le serveur vérifie le jeton à chaque demande.
   */
  const keptSession = async (): Promise<Session | null> => {
    const { user } = await kept();
    return user?.id ? { userId: user.id, email: user.email ?? '' } : null;
  };
  const member = async (): Promise<Session> => {
    requireNetwork();
    const asked = await keptSession();
    // Un jeton périmé se renouvelle d'abord, et cela peut durer. Si une autre personne s'est connectée entre-temps, la demande tombe.
    const session = await currentSession();
    if (!session || (asked && asked.userId !== session.userId)) throw new AppError('authRequired');
    return session;
  };

  /** Ceux qui suivent la session, pour leur dire un départ que la bibliothèque ne voit pas. */
  const followers = new Set<(session: Session | null) => void>();
  /**
   * L'appareil oublie la session tout de suite. La déconnexion de la bibliothèque, elle, renouvelle d'abord un jeton périmé :
   * finie une demi-minute plus tard, elle fermerait le compte ouvert entre-temps.
   */
  const forgetSession = async () => {
    await storage.removeItem(STORAGE_KEY);
    followers.forEach((follow) => follow(null));
  };

  const cards = async (request: PromiseLike<{ data: unknown; error: null } | { data: null; error: unknown }>) =>
    ((await unwrap(request)) as StoryRow[]).map(toStory);
  const byIds = async (ids: readonly string[]) =>
    (await Promise.all(chunks(ids, ROWS).map((some) => cards(supabase.rpc('stories_by_ids', { p_ids: some }))))).flat();
  /** Toutes les lignes d'une liste personnelle, aussi longue soit-elle. `page` doit trier sur une valeur unique. */
  const every = async <R>(
    page: (from: number, to: number) => PromiseLike<{ data: unknown; error: null } | { data: null; error: unknown }>,
  ): Promise<R[]> => {
    const rows: R[] = [];
    for (;;) {
      const more = (await unwrap(page(rows.length, rows.length + ROWS - 1))) as R[];
      rows.push(...more);
      if (more.length < ROWS) return rows;
    }
  };
  const byId = async (id: string) => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new AppError('notFound');
    const story = (await byIds([id]))[0];
    if (!story) throw new AppError('notFound');
    return story;
  };

  const update = async (id: string, patch: StoryPatch) => {
    const rows = await unwrap(supabase.from('stories').update(patch).eq('id', id).select('id'));
    if (!rows.length) throw new AppError('forbidden');
    return byId(id);
  };

  /** Ajoute ou retire une ligne (utilisateur, cible) ; répéter le même geste ne change rien. */
  const mark = async (
    table: 'saves' | 'thanks' | 'follows' | 'blocks',
    mine: string,
    other: string,
    target: string,
    on: boolean,
  ) => {
    const { userId } = await member();
    const row = { [mine]: userId, [other]: target };
    if (on)
      await unwrap(
        supabase
          .from(table)
          .upsert(row, { ignoreDuplicates: true, onConflict: `${mine},${other}` })
          .select(other),
      );
    else await unwrap(supabase.from(table).delete().match(row).select(other));
  };
  const marked = async (table: 'saves' | 'thanks' | 'follows', mine: string, other: string) => {
    const { userId } = await member();
    const rows = await every<Record<string, string>>((from, to) =>
      supabase
        .from(table)
        .select(other)
        .eq(mine, userId)
        .order('created_at', { ascending: false })
        .order(other)
        .range(from, to),
    );
    return [...new Set(rows.map((r) => r[other]!))];
  };

  return {
    kind: 'supabase',
    ping: async () => void (await unwrap(supabase.from('themes').select('code').limit(1))),

    auth: {
      session: async () => (await keptSession()) ?? currentSession(),
      onChange(listener) {
        followers.add(listener);
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          // `session()` donne déjà l'état de départ. Sans réseau, cet événement-ci dirait « personne » à tort.
          if (event === 'INITIAL_SESSION') return;
          listener(session ? { userId: session.user.id, email: session.user.email ?? '' } : null);
        });
        return () => {
          followers.delete(listener);
          data.subscription.unsubscribe();
        };
      },
      async signUp({ name, email, password }) {
        const data = await unwrap(
          supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { name: name.trim() }, emailRedirectTo: confirmUrl },
          }),
        );
        // Adresse déjà connue : Supabase répond sans identité, pour ne pas révéler l'existence du compte à un inconnu.
        if (data.user && data.user.identities?.length === 0) throw new AppError('emailTaken');
        return data.session ? 'signedIn' : 'confirmEmail';
      },
      signIn: async ({ email, password }) =>
        void (await unwrap(supabase.auth.signInWithPassword({ email: email.trim(), password }))),
      async signOut() {
        const { access_token: token } = await kept();
        await forgetSession();
        // Le serveur l'apprend si le réseau le permet. Sans lui, la session s'y éteint seule : l'appareil n'en a plus la clé.
        if (token) void supabase.auth.admin.signOut(token, 'local').catch(() => undefined);
      },
      async requestPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: recoveryUrl,
        });
        if (error) throw toAppError(error);
        return 'email';
      },
      async acceptLink(link) {
        // « hkeya://auth/callback » place « auth » dans l'hôte, une adresse web le place dans le chemin.
        const { host, pathname, searchParams } = new URL(link);
        const purpose = /auth\/(callback|recovery)\/*$/.exec(`${host}${pathname}`)?.[1];
        if (!purpose) return null;
        if (searchParams.has('error') || searchParams.has('error_code')) {
          throw new AppError('linkExpired', searchParams.get('error_description') ?? undefined);
        }
        const code = searchParams.get('code');
        if (!code) return null;
        try {
          await unwrap(supabase.auth.exchangeCodeForSession(code));
        } catch (error) {
          // Déjà utilisé, trop vieux ou ouvert sur un autre appareil : dans tous les cas, il en faut un nouveau.
          throw isAppError(error, 'network') ? error : new AppError('linkExpired', undefined, { cause: error });
        }
        return purpose === 'recovery' ? 'recovery' : 'confirmed';
      },
      setPassword: async (password) => void (await unwrap(supabase.auth.updateUser({ password }))),
      async deleteAccount() {
        const { userId } = await member();
        // Les histoires d'abord : la base ne laisse pas effacer un enregistrement encore utilisé. Puis les fichiers, tant que
        // le compte en donne le droit. Une coupure au milieu ne laisse rien d'audible, et le ménage quotidien finit le travail.
        await unwrap(supabase.from('stories').delete().eq('author_id', userId).select('id'));
        for (;;) {
          const files = await unwrap(supabase.storage.from(BUCKET).list(userId, { limit: 100 }));
          if (!files.length) break;
          await unwrap(supabase.storage.from(BUCKET).remove(files.map((f) => `${userId}/${f.name}`)));
        }
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw toAppError(error);
        await forgetSession();
      },
    },

    stories: {
      async list(filters, cursor) {
        const [min, max] = filters.length ? LENGTHS[filters.length] : [null, null];
        const after = readCursor(cursor);
        // Une ligne de plus que la page : sa présence dit s'il existe une suite.
        const rows = (await unwrap(
          supabase.rpc('list_stories', {
            p_query: filters.q?.trim().slice(0, LIMITS.queryMax) || null,
            p_theme: filters.theme ?? null,
            p_region: filters.region ?? null,
            p_langs: filters.langs?.length ? filters.langs : null,
            p_min_ms: min,
            p_max_ms: max,
            p_author: filters.tellerId ?? null,
            p_sort: filters.sort ?? 'recent',
            p_after_thanks: after?.[0] ?? null,
            p_after_at: after?.[1] ?? null,
            p_after_id: after?.[2] ?? null,
            p_limit: LIMITS.pageSize + 1,
          }),
        )) as StoryRow[];
        const page = rows.slice(0, LIMITS.pageSize);
        const last = page[page.length - 1];
        return {
          items: page.map(toStory),
          next: last && rows.length > page.length ? writeCursor([last.thanks_count, last.published_at, last.id]) : null,
        };
      },
      ofTheDay: async (day, lang) =>
        (await cards(supabase.rpc('story_of_the_day', { p_day: day, p_lang: lang })))[0] ?? null,
      byId,
      byIds: (ids) => byIds(ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id))),
      async mine() {
        const { userId } = await member();
        const rows = await every<StoryRow>((from, to) =>
          supabase
            .from('story_cards')
            .select('*')
            .eq('author_id', userId)
            .neq('status', 'removed')
            .order('published_at', { ascending: false })
            .order('id')
            .range(from, to),
        );
        return rows.map(toStory);
      },
      async publish(input) {
        const { userId } = await member();
        // La base donne le chemin, toujours le même pour un brouillon : si une réponse s'est perdue en route, l'envoi suivant
        // retrouve ce qui est déjà arrivé.
        const path = (await unwrap(supabase.rpc('announce_recording', { p_draft: input.recording }))) as string;
        const arrived = async () =>
          (await cards(supabase.from('story_cards').select('*').eq('audio_path', path)))[0] ?? null;
        let story = await arrived();
        if (story) {
          // Le formulaire a pu changer depuis cet envoi-là : c'est le dernier qui compte, la visibilité la première.
          story = await update(story.id, formOf(input));
        } else {
          const { body, contentType } = await recordings.read(input.recording);
          const sent = await supabase.storage
            .from(BUCKET)
            .upload(path, body, { contentType, cacheControl: '31536000' });
          if (sent.error && !/exists|duplicate/i.test(sent.error.message)) throw toAppError(sent.error);
          const { error } = await supabase.from('stories').insert({
            author_id: userId, title: input.title.trim(), summary: input.summary.trim(), place: input.place.trim(), lang: input.lang,
            theme: input.theme, region: input.region, duration_ms: Math.round(input.durationMs), audio_path: path, visibility: input.visibility,
          }); // prettier-ignore
          if (error) {
            const reason = toAppError(error);
            // Fiche refusée : le fichier ne servira pas. Réseau coupé : elle est peut-être passée, on ne touche à rien.
            if (reason.code !== 'network') await supabase.storage.from(BUCKET).remove([path]);
            throw reason;
          }
          story = await arrived();
        }
        if (!story) throw new AppError('unknown', 'histoire publiée introuvable');
        await recordings.remove(input.recording);
        return story;
      },
      update,
      async remove(id) {
        const rows = (await unwrap(supabase.from('stories').delete().eq('id', id).select('audio_path'))) as {
          audio_path: string;
        }[];
        if (!rows[0]) throw new AppError('forbidden');
        // Si le fichier résiste (réseau), il n'est plus audible par personne : le ménage quotidien l'effacera.
        await supabase.storage.from(BUCKET).remove([rows[0].audio_path]);
        audioPaths.delete(id);
      },
      async audio(story) {
        if (!audioPaths.has(story.id)) await byId(story.id);
        const path = audioPaths.get(story.id);
        if (!path) throw new AppError('audio');
        const { signedUrl } = await unwrap(supabase.storage.from(BUCKET).createSignedUrl(path, AUDIO_TTL_S));
        return { uri: signedUrl };
      },
    },

    library: {
      savedIds: () => marked('saves', 'user_id', 'story_id'),
      setSaved: (id, on) => mark('saves', 'user_id', 'story_id', id, on),
      thankedIds: () => marked('thanks', 'user_id', 'story_id'),
      setThanked: (id, on) => mark('thanks', 'user_id', 'story_id', id, on),
      async progress() {
        await member();
        const rows = await every<{
          story_id: string;
          position_ms: number;
          completed_at: string | null;
          updated_at: string;
        }>((from, to) =>
          supabase
            .from('listens')
            .select('story_id, position_ms, completed_at, updated_at')
            // Un ordre qui ne bouge pas pendant qu'on lit : une écoute en cours changerait les pages suivantes.
            .order('story_id')
            .range(from, to),
        );
        return rows
          .map((r) => ({
            storyId: r.story_id,
            positionMs: r.position_ms,
            completedAt: r.completed_at && new Date(r.completed_at).toISOString(),
            updatedAt: new Date(r.updated_at).toISOString(),
          }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      async saveProgress(entries, userId) {
        const rows = entries
          .filter((e) => /^[0-9a-f-]{36}$/i.test(e.storyId))
          .map((e) => ({
            story_id: e.storyId,
            position_ms: Math.round(e.positionMs),
            completed_at: e.completedAt,
            updated_at: e.updatedAt,
          }));
        if ((await member()).userId !== userId) throw new AppError('forbidden');
        for (const some of chunks(rows, ROWS)) {
          const { error } = await supabase.rpc('save_progress', { p_user: userId, p_entries: some });
          if (error) throw toAppError(error);
        }
      },
    },

    people: {
      async me(): Promise<Me> {
        const { userId, email } = await member();
        return { ...(await this.teller(userId)), email };
      },
      async updateMe({ name, bio, region, doorSeed }) {
        const { userId } = await member();
        const patch = { name: name?.trim(), bio: bio?.trim(), region, door_seed: doorSeed };
        await unwrap(supabase.from('profiles').update(patch).eq('id', userId).select('id'));
        return this.me();
      },
      async teller(id) {
        if (!/^[0-9a-f-]{36}$/i.test(id)) throw new AppError('notFound');
        const rows = (await unwrap(supabase.rpc('teller_card', { p_id: id }))) as (TellerRow & {
          bio: string;
          follower_count: number;
          story_count: number;
        })[];
        const row = rows[0];
        if (!row) throw new AppError('notFound');
        return {
          ...toSummary(row),
          bio: row.bio,
          isSample: false,
          storyCount: Number(row.story_count),
          followerCount: row.follower_count,
        };
      },
      followingIds: () => marked('follows', 'follower_id', 'teller_id'),
      async following() {
        await member();
        const rows = await every<{ person: TellerRow | null }>((from, to) =>
          supabase
            .from('follows')
            .select('person:profiles!follows_teller_id_fkey(id, name, door_seed, region)')
            .order('created_at', { ascending: false })
            .order('teller_id')
            .range(from, to),
        );
        return rows.flatMap((r) => (r.person ? [toSummary(r.person)] : []));
      },
      setFollowing: (id, on) => mark('follows', 'follower_id', 'teller_id', id, on),
      async blocked() {
        await member();
        const rows = await every<{ person: TellerRow | null }>((from, to) =>
          supabase
            .from('blocks')
            .select('person:profiles!blocks_blocked_id_fkey(id, name, door_seed, region)')
            .order('created_at', { ascending: false })
            .order('blocked_id')
            .range(from, to),
        );
        return rows.flatMap((r) => (r.person ? [toSummary(r.person)] : []));
      },
      setBlocked: (id, on) => mark('blocks', 'blocker_id', 'blocked_id', id, on),
    },

    inbox: {
      async list() {
        await member();
        const rows = (await unwrap(
          supabase
            .from('notifications')
            .select(
              'id, kind, created_at, read_at, actor:profiles!notifications_actor_id_fkey(id, name, door_seed, region), story:stories(id, title, theme, tile_seed)',
            )
            .order('created_at', { ascending: false })
            .limit(60),
        )) as unknown as InboxRow[];
        // Une histoire retirée ou dépubliée depuis n'est plus lisible : sa notification n'a plus de sens.
        return rows.filter((r) => r.story || (r.kind !== 'new_story' && r.kind !== 'thanks')).map(toInboxItem);
      },
      async markRead(id) {
        const { userId } = await member();
        const unread = supabase
          .from('notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('user_id', userId)
          .is('read_at', null);
        await unwrap((id ? unread.eq('id', id) : unread).select('id'));
      },
      async settings() {
        await member();
        const row = await unwrap(supabase.from('inbox_settings').select('new_stories, thanks, follows').single());
        return {
          newStories: row.new_stories as boolean,
          thanks: row.thanks as boolean,
          follows: row.follows as boolean,
        };
      },
      async saveSettings({ newStories, thanks, follows }) {
        const { userId } = await member();
        await unwrap(
          supabase
            .from('inbox_settings')
            .update({ new_stories: newStories, thanks, follows })
            .eq('user_id', userId)
            .select('user_id'),
        );
      },
    },

    safety: {
      async report({ storyId, tellerId, reason, details }) {
        const { userId } = await member();
        const { error } = await supabase.from('reports').insert({
          reporter_id: userId,
          story_id: storyId ?? null,
          teller_id: tellerId ?? null,
          reason,
          details: details.trim(),
        });
        // Déjà signalé par la même personne : le résultat attendu est en place.
        if (error && error.code !== '23505') throw toAppError(error);
      },
    },
  };
}
