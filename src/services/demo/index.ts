import * as Crypto from 'expo-crypto';

import { seedOf } from '@/design-system/tile/glaze.ts';
import { LOCALES } from '@/i18n/locales';
import { oneLine, tidy } from '@/lib/clean';
import { LIMITS, type Story, type TellerSummary } from '@/lib/domain';
import { newId } from '@/lib/id';
import { mergeProgress } from '@/lib/progress';
import { isReservedName, matches } from '@/lib/search';

import { readCursor, writeCursor } from '../cursor';
import { AppError } from '../errors';
import { type Backend, formOf, type Page, type Session, type StoryFilters, type StoryPatch } from '../ports';
import { recordings } from '../recordings';

import { firstInbox, SAMPLE_AUDIO, SAMPLE_TELLERS, sampleStories } from './samples';
import { type DemoState, type DemoStory, DemoStore, type DemoUser, type UserSpace } from './state';

const DAY_MS = 86_400_000;

/**
 * Adaptateur de démonstration. Il exécute les vraies règles du produit (droits, tri, recherche, blocage)
 * et garde ce que la personne crée sur cet appareil. Il n'envoie rien et ne prétend jamais le contraire.
 */
export function createDemoBackend(): Backend {
  const store = new DemoStore();
  const listeners = new Set<(session: Session | null) => void>();
  let offline = false;

  const guard = () => {
    if (offline) throw new AppError('network');
  };

  const hash = (salt: string, password: string) =>
    Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

  const sessionOf = (state: DemoState): Session | null => {
    const user = state.users.find((u) => u.id === state.session);
    return user ? { userId: user.id, email: user.email } : null;
  };
  const announce = async () => {
    const session = sessionOf(await store.read());
    listeners.forEach((l) => l(session));
  };

  const memberOf = (state: DemoState): DemoUser => {
    const user = state.users.find((u) => u.id === state.session);
    if (!user) throw new AppError('authRequired');
    return user;
  };
  const spaceOf = (state: DemoState): UserSpace => state.spaces[memberOf(state).id]!;

  const summaryOf = (state: DemoState, id: string): TellerSummary | null => {
    const user = state.users.find((u) => u.id === id);
    if (user) return { id, name: user.name, doorSeed: user.doorSeed, region: user.region };
    const sample = SAMPLE_TELLERS.find((s) => s.id === id);
    return sample ? { id, name: sample.name, doorSeed: sample.doorSeed, region: sample.region } : null;
  };

  const own = (state: DemoState, story: DemoStory): Story => {
    const { tellerId, recording: _recording, wasPublic: _wasPublic, ...rest } = story;
    return { ...rest, teller: summaryOf(state, tellerId)!, isSample: false };
  };

  const samplesCache = new Map<number, Story[]>();
  const samples = (state: DemoState): Story[] => {
    let list = samplesCache.get(state.installedAt);
    if (!list) samplesCache.set(state.installedAt, (list = sampleStories(state.installedAt)));
    // Un merci donné pendant la démonstration compte vraiment, et seulement celui-là.
    return list.map((s) => {
      const thanks = Object.values(state.spaces).filter((x) => x.thanked.includes(s.id)).length;
      return thanks ? { ...s, thanksCount: thanks } : s;
    });
  };

  /** Ce que la personne connectée a le droit de voir. */
  const visible = (state: DemoState): Story[] => {
    const space = state.session ? state.spaces[state.session] : undefined;
    return [...state.stories.map((s) => own(state, s)), ...samples(state)].filter(
      (s) =>
        (s.visibility === 'public' && s.status === 'published'
          ? !space?.blocked.includes(s.teller.id)
          : s.teller.id === state.session) && !(space?.hidden.includes(s.id) && s.teller.id !== state.session),
    );
  };
  const listed = (state: DemoState) =>
    visible(state).filter((s) => s.visibility === 'public' && s.status === 'published');

  /** Un nom devient public avec la première histoire publique. Avant cela, seules les personnes liées à ce compte le voient. */
  const known = (state: DemoState, id: string): boolean => {
    if (id === state.session || SAMPLE_TELLERS.some((s) => s.id === id)) return true;
    if (state.stories.some((s) => s.tellerId === id && s.visibility === 'public' && s.status === 'published'))
      return true;
    const space = state.session ? state.spaces[state.session] : undefined;
    return (
      !!space &&
      (space.following.includes(id) || space.blocked.includes(id) || space.inbox.some((i) => i.actor?.id === id))
    );
  };

  /** Une histoire que la personne connectée peut voir, sinon l'action est refusée, comme sur le serveur. */
  const reachable = (state: DemoState, id: string): Story => {
    const story = visible(state).find((s) => s.id === id);
    if (!story) throw new AppError('forbidden');
    return story;
  };

  /** Prévient un compte de cet appareil, selon ses réglages et ses blocages, et une seule fois par événement. */
  const notify = (
    state: DemoState,
    to: string,
    kind: 'new_story' | 'thanks' | 'follow',
    actorId: string,
    story: Story | null,
  ) => {
    const space = state.spaces[to];
    if (!space || to === actorId || space.blocked.includes(actorId)) return;
    const wanted = {
      new_story: space.inboxSettings.newStories,
      thanks: space.inboxSettings.thanks,
      follow: space.inboxSettings.follows,
    };
    if (!wanted[kind]) return;
    if (space.inbox.some((i) => i.kind === kind && i.actor?.id === actorId && i.story?.id === story?.id)) return;
    space.inbox.unshift({
      id: newId(),
      kind,
      actor: summaryOf(state, actorId),
      story: story && { id: story.id, title: story.title, theme: story.theme, tileSeed: story.tileSeed },
      createdAt: new Date().toISOString(),
      readAt: null,
      isSample: false,
    });
  };
  const tellFollowers = (state: DemoState, story: Story) => {
    for (const [id, space] of Object.entries(state.spaces)) {
      if (space.following.includes(story.teller.id)) notify(state, id, 'new_story', story.teller.id, story);
    }
  };

  const revise = (state: DemoState, story: DemoStory, patch: StoryPatch): Story => {
    Object.assign(story, patch);
    story.title = oneLine(story.title);
    story.summary = tidy(story.summary);
    story.place = oneLine(story.place);
    if (story.visibility === 'public' && !story.wasPublic) {
      // Gardée pour soi jusqu'ici : elle paraît aujourd'hui.
      story.wasPublic = true;
      story.publishedAt = new Date().toISOString();
      tellFollowers(state, own(state, story));
    }
    return own(state, story);
  };

  /** Une histoire effacée quitte aussi les murs, les listes et les notifications des autres. */
  const forget = (state: DemoState, ids: readonly string[]) => {
    for (const space of Object.values(state.spaces)) {
      space.saved = space.saved.filter((x) => !ids.includes(x));
      space.thanked = space.thanked.filter((x) => !ids.includes(x));
      space.progress = space.progress.filter((x) => !ids.includes(x.storyId));
      space.inbox = space.inbox.filter((x) => !x.story || !ids.includes(x.story.id));
    }
  };

  const wordsOf = (s: Story) =>
    [
      s.title, s.summary, s.place, s.teller.name,
      ...Object.values(LOCALES).flatMap((l) => [s.region ? l.messages.regions[s.region] : '', l.messages.themes[s.theme]]),
    ].join(' '); // prettier-ignore

  const passes = (s: Story, f: StoryFilters) =>
    (!f.theme || s.theme === f.theme) &&
    (!f.region || s.region === f.region) &&
    (!f.langs?.length || f.langs.includes(s.lang)) &&
    (!f.tellerId || s.teller.id === f.tellerId) &&
    (!f.length ||
      (f.length === 'short'
        ? s.durationMs < 60_000
        : f.length === 'medium'
          ? s.durationMs >= 60_000 && s.durationMs <= 300_000
          : s.durationMs > 300_000)) &&
    (!f.q || matches(wordsOf(s), f.q));

  const byRecent = (a: Story, b: Story) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);
  const byThanks = (a: Story, b: Story) => b.thanksCount - a.thanksCount || byRecent(a, b);
  const recent = (at: string) => Date.now() - Date.parse(at) < DAY_MS;

  return {
    kind: 'demo',
    ping: async () => guard(),

    auth: {
      session: async () => sessionOf(await store.read()),
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      async signUp({ name, email, password }) {
        guard();
        const address = email.trim().toLowerCase();
        const salt = newId();
        const digest = await hash(salt, password);
        await store.write((state) => {
          if (state.users.some((u) => u.email === address)) throw new AppError('emailTaken');
          const id = newId();
          state.users.push({
            id,
            email: address,
            salt,
            hash: digest,
            // Nom réservé : un nom provisoire, comme sur le serveur.
            name: isReservedName(name) ? `Voix ${1000 + (seedOf(id) % 9000)}` : oneLine(name),
            bio: '',
            region: null,
            doorSeed: seedOf(id),
            createdAt: new Date().toISOString(),
          });
          state.spaces[id] = {
            saved: [], thanked: [], progress: [], following: [], blocked: [], hidden: [], reports: [],
            inbox: firstInbox(Date.now(), samples(state)),
            inboxSettings: { newStories: true, thanks: true, follows: true },
          }; // prettier-ignore
          state.session = id;
        });
        await announce();
        return 'signedIn';
      },
      async signIn({ email, password }) {
        guard();
        const state = await store.read();
        const user = state.users.find((u) => u.email === email.trim().toLowerCase());
        if (!user || (await hash(user.salt, password)) !== user.hash) throw new AppError('credentials');
        await store.write((s) => {
          s.session = user.id;
          s.recovering = null;
        });
        await announce();
      },
      async signOut() {
        await store.write((s) => {
          s.session = null;
          s.recovering = null;
        });
        await announce();
      },
      async requestPasswordReset(email) {
        guard();
        await store.write((s) => {
          s.recovering = s.users.find((u) => u.email === email.trim().toLowerCase())?.id ?? null;
        });
        return 'demo';
      },
      acceptLink: async () => null,
      async setPassword(password) {
        guard();
        const salt = newId();
        const digest = await hash(salt, password);
        await store.write((s) => {
          const user = s.users.find((u) => u.id === (s.recovering ?? s.session));
          if (!user) throw new AppError('linkExpired');
          user.salt = salt;
          user.hash = digest;
          s.session = user.id;
          s.recovering = null;
        });
        await announce();
      },
      async deleteAccount() {
        guard();
        const removed = await store.write((s) => {
          const id = memberOf(s).id;
          const mine = s.stories.filter((x) => x.tellerId === id);
          s.stories = s.stories.filter((x) => x.tellerId !== id);
          forget(
            s,
            mine.map((x) => x.id),
          );
          s.users = s.users.filter((u) => u.id !== id);
          delete s.spaces[id];
          s.session = null;
          return mine;
        });
        await Promise.all(removed.map((x) => recordings.remove(x.recording)));
        await announce();
      },
    },

    stories: {
      async list(filters, cursor): Promise<Page<Story>> {
        guard();
        const order = filters.sort === 'thanked' ? byThanks : byRecent;
        const after = readCursor(cursor);
        const seen = after && ({ thanksCount: after[0], publishedAt: after[1], id: after[2] } as Story);
        const all = listed(await store.read())
          .filter((s) => passes(s, filters) && (!seen || order(seen, s) < 0))
          .sort(order);
        const items = all.slice(0, LIMITS.pageSize);
        const last = items[items.length - 1];
        return {
          items,
          next: last && all.length > items.length ? writeCursor([last.thanksCount, last.publishedAt, last.id]) : null,
        };
      },
      async ofTheDay(day, lang) {
        guard();
        const all = listed(await store.read());
        const pool = all.some((s) => s.lang === lang) ? all.filter((s) => s.lang === lang) : all;
        return pool.sort((a, b) => seedOf(a.id + day) - seedOf(b.id + day))[0] ?? null;
      },
      async byId(id) {
        guard();
        const story = visible(await store.read()).find((s) => s.id === id);
        if (!story) throw new AppError('notFound');
        return story;
      },
      async byIds(ids) {
        guard();
        return visible(await store.read()).filter((s) => ids.includes(s.id));
      },
      async mine() {
        guard();
        const state = await store.read();
        const { id } = memberOf(state);
        return state.stories
          .filter((s) => s.tellerId === id)
          .map((s) => own(state, s))
          .sort(byRecent);
      },
      async publish(input) {
        guard();
        return store.write((state) => {
          const { id: tellerId } = memberOf(state);
          const sent = state.stories.find((s) => s.tellerId === tellerId && s.recording === input.recording);
          // Déjà arrivée, mais la réponse s'est perdue : le formulaire a pu changer depuis, c'est le dernier qui compte.
          if (sent) return revise(state, sent, formOf(input));
          if (state.published.some((p) => p.recording === input.recording)) throw new AppError('forbidden');
          if (state.published.filter((p) => p.tellerId === tellerId && recent(p.at)).length >= LIMITS.storiesPerDay)
            throw new AppError('dailyLimit');
          const id = newId();
          state.published.push({ tellerId, recording: input.recording, at: new Date().toISOString() });
          const story: DemoStory = {
            id, tellerId, recording: input.recording,
            title: oneLine(input.title), summary: tidy(input.summary), place: oneLine(input.place),
            lang: input.lang, theme: input.theme, region: input.region, durationMs: input.durationMs,
            segments: null, visibility: input.visibility, status: 'published', tileSeed: seedOf(id), thanksCount: 0,
            publishedAt: new Date().toISOString(), wasPublic: input.visibility === 'public',
          }; // prettier-ignore
          state.stories.push(story);
          const published = own(state, story);
          if (story.visibility === 'public') tellFollowers(state, published);
          return published;
        });
      },
      async update(id, patch) {
        guard();
        return store.write((state) => {
          const story = state.stories.find((s) => s.id === id);
          if (!story || story.tellerId !== memberOf(state).id) throw new AppError('forbidden');
          return revise(state, story, patch);
        });
      },
      async remove(id) {
        guard();
        const recording = await store.write((state) => {
          const story = state.stories.find((s) => s.id === id);
          if (!story || story.tellerId !== memberOf(state).id) throw new AppError('forbidden');
          state.stories = state.stories.filter((s) => s !== story);
          forget(state, [id]);
          return story.recording;
        });
        await recordings.remove(recording);
      },
      async audio(story) {
        guard();
        const sample = SAMPLE_AUDIO[story.id];
        if (sample !== undefined) return sample;
        const saved = (await store.read()).stories.find((s) => s.id === story.id);
        if (!saved) throw new AppError('audio');
        return { uri: await recordings.uri(saved.recording) };
      },
    },

    library: {
      savedIds: async () => [...spaceOf(await store.read()).saved],
      async setSaved(id, on) {
        guard();
        await store.write((state) => {
          if (on) reachable(state, id);
          toggle(spaceOf(state).saved, id, on);
        });
      },
      thankedIds: async () => [...spaceOf(await store.read()).thanked],
      async setThanked(id, on) {
        guard();
        await store.write((state) => {
          const me = memberOf(state).id;
          const { teller } = on ? reachable(state, id) : { teller: null };
          if (teller && (teller.id === me || state.spaces[teller.id]?.blocked.includes(me)))
            throw new AppError('forbidden');
          toggle(spaceOf(state).thanked, id, on);
          const story = state.stories.find((s) => s.id === id);
          if (!story) return;
          story.thanksCount = Object.values(state.spaces).filter((x) => x.thanked.includes(id)).length;
          if (on) notify(state, story.tellerId, 'thanks', me, own(state, story));
        });
      },
      async progress() {
        guard();
        return [...spaceOf(await store.read()).progress];
      },
      async saveProgress(entries, userId) {
        guard();
        await store.write((state) => {
          if (memberOf(state).id !== userId) throw new AppError('forbidden');
          const space = spaceOf(state);
          space.progress = mergeProgress(space.progress, entries);
        });
      },
    },

    people: {
      async me() {
        guard();
        const state = await store.read();
        const user = memberOf(state);
        return {
          id: user.id, email: user.email, name: user.name, bio: user.bio, region: user.region, doorSeed: user.doorSeed, isSample: false,
          storyCount: state.stories.filter((s) => s.tellerId === user.id).length,
          followerCount: Object.values(state.spaces).filter((x) => x.following.includes(user.id)).length,
        }; // prettier-ignore
      },
      async updateMe(patch) {
        guard();
        if (patch.name && isReservedName(patch.name)) throw new AppError('nameReserved');
        await store.write((state) => {
          const user = Object.assign(memberOf(state), patch);
          user.name = oneLine(user.name);
          user.bio = tidy(user.bio);
        });
        return this.me();
      },
      async teller(id) {
        guard();
        const state = await store.read();
        const summary = known(state, id) ? summaryOf(state, id) : null;
        if (!summary) throw new AppError('notFound');
        const sample = SAMPLE_TELLERS.find((s) => s.id === id);
        return {
          ...summary,
          bio: sample?.bio ?? state.users.find((u) => u.id === id)?.bio ?? '',
          isSample: !!sample,
          storyCount: listed(state).filter((s) => s.teller.id === id).length,
          followerCount: Object.values(state.spaces).filter((x) => x.following.includes(id)).length,
        };
      },
      followingIds: async () => [...spaceOf(await store.read()).following],
      async following() {
        const state = await store.read();
        return spaceOf(state)
          .following.map((id) => summaryOf(state, id))
          .filter((x) => x !== null);
      },
      async setFollowing(id, on) {
        guard();
        await store.write((state) => {
          const me = memberOf(state).id;
          // Seulement quelqu'un que l'on voit déjà : un identifiant ne suffit pas à lire le nom d'une personne discrète.
          if (on && (id === me || !known(state, id) || state.spaces[id]?.blocked.includes(me)))
            throw new AppError('forbidden');
          toggle(spaceOf(state).following, id, on);
          if (on) notify(state, id, 'follow', me, null);
        });
      },
      async blocked() {
        const state = await store.read();
        return spaceOf(state)
          .blocked.map((id) => summaryOf(state, id))
          .filter((x) => x !== null);
      },
      async setBlocked(id, on) {
        guard();
        await store.write((state) => {
          const space = spaceOf(state);
          if (on && !known(state, id)) throw new AppError('forbidden');
          toggle(space.blocked, id, on);
          if (!on) return;
          // Bloquer coupe le lien dans les deux sens, et retire les notifications échangées.
          const me = memberOf(state).id;
          toggle(space.following, id, false);
          space.inbox = space.inbox.filter((i) => i.actor?.id !== id);
          const other = state.spaces[id];
          if (!other) return;
          toggle(other.following, me, false);
          other.inbox = other.inbox.filter((i) => i.actor?.id !== me);
        });
      },
    },

    inbox: {
      async list() {
        guard();
        return [...spaceOf(await store.read()).inbox];
      },
      async markRead(id) {
        guard();
        const readAt = new Date().toISOString();
        await store.write((s) => {
          const space = spaceOf(s);
          space.inbox = space.inbox.map((i) => (i.readAt || (id && i.id !== id) ? i : { ...i, readAt }));
        });
      },
      settings: async () => spaceOf(await store.read()).inboxSettings,
      saveSettings: async (settings) => void (guard(), await store.write((s) => (spaceOf(s).inboxSettings = settings))),
    },

    safety: {
      async report({ storyId, tellerId, reason, details }) {
        guard();
        await store.write((state) => {
          const space = spaceOf(state);
          if (space.reports.some((r) => r.storyId === storyId && r.tellerId === tellerId)) return;
          if (storyId) reachable(state, storyId);
          if (space.reports.filter((r) => recent(r.at)).length >= LIMITS.reportsPerDay) throw new AppError('tooMany');
          space.reports.push({ storyId, tellerId, reason, details, at: new Date().toISOString() });
          if (!storyId) return;
          toggle(space.hidden, storyId, true);
          // Même règle que sur le serveur, entre les comptes de cet appareil.
          const story = state.stories.find((s) => s.id === storyId);
          const reporters = state.users.filter(
            (u) =>
              Date.now() - Date.parse(u.createdAt) > LIMITS.reporterMinAgeMs &&
              state.spaces[u.id]!.reports.some((r) => r.storyId === storyId),
          );
          if (!story || story.status !== 'published' || reporters.length < LIMITS.reportsToReview) return;
          story.status = 'review';
          const { id, title, theme, tileSeed } = story;
          state.spaces[story.tellerId]?.inbox.unshift({
            id: newId(),
            kind: 'review',
            actor: null,
            story: { id, title, theme, tileSeed },
            createdAt: new Date().toISOString(),
            readAt: null,
            isSample: false,
          });
        });
      },
    },

    demo: {
      offline: () => offline,
      setOffline: (on) => {
        offline = on;
      },
      async reset() {
        offline = false;
        await Promise.all([store.reset(), recordings.clear()]);
        await announce();
      },
    },
  };
}

function toggle(list: string[], id: string, on: boolean) {
  const at = list.indexOf(id);
  if (on && at < 0) list.unshift(id);
  if (!on && at >= 0) list.splice(at, 1);
}
