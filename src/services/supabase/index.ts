import { createClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { AppState, Platform } from 'react-native';

import type { Me, Outing, RegionCode, Suggestion, Visit } from '@/lib/domain';

import { AppError, isAppError } from '../errors';
import { localGateways } from '../local/gateways';
import { countOf, emptySpace, GUEST, LocalStore } from '../local/store';
import type { Backend, NotebookGateway, OutingsGateway, Session, SuggestionsGateway } from '../ports';

import { requireNetwork, toAppError, unwrap } from './errors';
import { sessionStorage } from './sessionStorage';

const STORAGE_KEY = 'hkeya.session';

/** Lignes par demande. Supabase en rend mille au plus, sans dire qu'il en manque : une longue liste se lit page après page. */
const ROWS = 200;

interface OutingRow {
  id: string;
  title: string;
  day: string;
  starts_at: string;
  from_region: RegionCode;
  note: string;
  updated_at: string;
  outing_stops: { id: string; position: number; place_id: string | null; label: string; minutes: number }[];
  outing_people: { position: number; name: string }[];
  outing_pack: { id: string; position: number; text: string; done: boolean }[];
}

const inOrder = <T extends { position: number }>(rows: readonly T[]) =>
  [...rows].sort((a, b) => a.position - b.position);

const toOuting = (row: OutingRow): Outing => ({
  id: row.id,
  title: row.title,
  day: row.day,
  startsAt: row.starts_at.slice(0, 5),
  from: row.from_region,
  stops: inOrder(row.outing_stops).map(({ id, place_id, label, minutes }) => ({
    id,
    placeId: place_id,
    label,
    minutes,
  })),
  people: inOrder(row.outing_people).map(({ name }) => name),
  pack: inOrder(row.outing_pack).map(({ id, text, done }) => ({ id, text, done })),
  note: row.note,
  updatedAt: row.updated_at,
});

/** Ce que les essais remplacent : le trousseau et le réseau. Tout le reste est identique à l'application. */
interface Wiring {
  storage?: Pick<typeof sessionStorage, 'getItem' | 'setItem' | 'removeItem'>;
  fetch?: typeof fetch;
  local?: LocalStore;
}

export function createSupabaseBackend(
  url: string,
  publishableKey: string,
  { storage = sessionStorage, fetch, local = new LocalStore() }: Wiring = {},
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

  const setSaved = async (userId: string, placeId: string, on: boolean) => {
    if (on)
      await unwrap(
        supabase
          .from('saves')
          .upsert({ user_id: userId, place_id: placeId }, { ignoreDuplicates: true, onConflict: 'user_id,place_id' })
          .select('place_id'),
      );
    else await unwrap(supabase.from('saves').delete().match({ user_id: userId, place_id: placeId }).select('place_id'));
  };
  const saveVisit = (userId: string, { placeId, day, note }: Visit) =>
    unwrap(
      supabase
        .from('visits')
        .upsert({ user_id: userId, place_id: placeId, day, note }, { onConflict: 'user_id,place_id' })
        .select('place_id'),
    );
  /** La sortie et ses étapes s'écrivent ensemble ou pas du tout : c'est une fonction de la base qui s'en charge. */
  const saveOuting = async (outing: Outing) => {
    const { error } = await supabase.rpc('save_outing', {
      p_outing: {
        id: outing.id,
        title: outing.title,
        day: outing.day,
        starts_at: outing.startsAt,
        from_region: outing.from,
        note: outing.note,
        stops: outing.stops.map(({ id, placeId, label, minutes }) => ({ id, place_id: placeId, label, minutes })),
        people: outing.people,
        pack: outing.pack,
      },
    });
    if (error) throw toAppError(error);
  };

  const server: { notebook: NotebookGateway; outings: OutingsGateway; suggestions: SuggestionsGateway } = {
    notebook: {
      async saved() {
        const { userId } = await member();
        const rows = await every<{ place_id: string }>((from, to) =>
          supabase
            .from('saves')
            .select('place_id')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .order('place_id')
            .range(from, to),
        );
        return rows.map((row) => row.place_id);
      },
      setSaved: async (placeId, on) => setSaved((await member()).userId, placeId, on),
      async visits() {
        const { userId } = await member();
        const rows = await every<{ place_id: string; day: string; note: string }>((from, to) =>
          supabase
            .from('visits')
            .select('place_id, day, note')
            .eq('user_id', userId)
            .order('day', { ascending: false })
            .order('place_id')
            .range(from, to),
        );
        return rows.map(({ place_id, day, note }) => ({ placeId: place_id, day, note }));
      },
      saveVisit: async (visit) => void (await saveVisit((await member()).userId, visit)),
      async removeVisit(placeId) {
        const { userId } = await member();
        await unwrap(supabase.from('visits').delete().match({ user_id: userId, place_id: placeId }).select('place_id'));
      },
    },
    outings: {
      async list() {
        const { userId } = await member();
        const rows = await every<OutingRow>((from, to) =>
          supabase
            .from('outings')
            .select('*, outing_stops(*), outing_people(*), outing_pack(*)')
            .eq('user_id', userId)
            .order('day')
            .order('id')
            .range(from, to),
        );
        return rows.map(toOuting);
      },
      async save(outing) {
        await member();
        await saveOuting(outing);
      },
      async remove(id) {
        const { userId } = await member();
        await unwrap(supabase.from('outings').delete().match({ user_id: userId, id }).select('id'));
      },
    },
    suggestions: {
      async mine() {
        const { userId } = await member();
        const rows = await every<Omit<Suggestion, 'createdAt'> & { created_at: string }>((from, to) =>
          supabase
            .from('suggestions')
            .select('id, name, region, kind, text, status, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to),
        );
        return rows.map(({ created_at, ...row }) => ({ ...row, createdAt: created_at }));
      },
      async send(id, input) {
        const { userId } = await member();
        await unwrap(
          supabase
            .from('suggestions')
            .upsert({ id, user_id: userId, ...input }, { ignoreDuplicates: true, onConflict: 'id' })
            .select('id'),
        );
      },
      async withdraw(id) {
        const { userId } = await member();
        await unwrap(supabase.from('suggestions').delete().match({ user_id: userId, id }).select('id'));
      },
    },
  };

  /** Sans compte, le carnet et les sorties vivent sur l'appareil. Avec un compte, sur le serveur. Les écrans ne voient pas la différence. */
  const guest = localGateways(local, () => GUEST);
  const side = async () => ((await keptSession()) ? server : guest);

  return {
    kind: 'supabase',
    ping: async () => void (await unwrap(supabase.from('places').select('id').limit(1))),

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
        await member();
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw toAppError(error);
        await forgetSession();
      },
    },

    notebook: {
      saved: async () => (await side()).notebook.saved(),
      setSaved: async (placeId, on) => (await side()).notebook.setSaved(placeId, on),
      visits: async () => (await side()).notebook.visits(),
      saveVisit: async (visit) => (await side()).notebook.saveVisit(visit),
      removeVisit: async (placeId) => (await side()).notebook.removeVisit(placeId),
    },
    outings: {
      list: async () => (await side()).outings.list(),
      save: async (outing) => (await side()).outings.save(outing),
      remove: async (id) => (await side()).outings.remove(id),
    },
    suggestions: {
      mine: async () => ((await keptSession()) ? server.suggestions.mine() : []),
      // Une proposition attend une réponse : il faut savoir à qui la donner.
      send: server.suggestions.send,
      withdraw: server.suggestions.withdraw,
    },

    people: {
      async me() {
        const session = await keptSession();
        if (!session) return null;
        await member();
        const row = (await unwrap(
          supabase.from('profiles').select('id, name').eq('id', session.userId).single(),
        )) as Omit<Me, 'email'>;
        return { ...row, email: session.email };
      },
      async rename(name) {
        const { userId } = await member();
        await unwrap(supabase.from('profiles').update({ name }).eq('id', userId).select('id'));
      },
    },

    /** Une coupure au milieu ne perd rien : l'espace de l'appareil ne se vide qu'une fois tout arrivé, et rejouer ne double rien. */
    async adopt() {
      const state = await local.read();
      const space = state.spaces[GUEST];
      if (!space || !countOf(space)) return 0;
      const { userId } = await member();
      const known = new Map((await server.outings.list()).map((o) => [o.id, o.updatedAt]));
      const visited = new Map((await server.notebook.visits()).map((v) => [v.placeId, v.day]));
      for (const placeId of [...space.saved].reverse()) await setSaved(userId, placeId, true);
      for (const visit of space.visits) {
        if ((visited.get(visit.placeId) ?? '') < visit.day) await saveVisit(userId, visit);
      }
      for (const outing of space.outings) {
        if (Date.parse(known.get(outing.id) ?? '1970-01-01') < Date.parse(outing.updatedAt)) await saveOuting(outing);
      }
      const count = countOf(space);
      await local.write((s) => {
        s.spaces[GUEST] = emptySpace();
      });
      return count;
    },

    async wipe() {
      await local.wipe();
      await forgetSession();
    },
  };
}
