import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react-native';

import { useSession } from '@/features/auth/session';
import { UNSENT_KEY, useGuestProgress, useUnsent } from '@/features/library/progress';
import { usePlayer } from '@/features/player/store';
import { usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import { LOCALES } from '@/i18n';
import type { Story } from '@/lib/domain';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { isPersistable, keys, queryClient } from '@/services/query';
import { recordings } from '@/services/recordings';

import { MEMBER, openApp, speaker } from './app';
import { advance, button, draft, eventually, fr, go, hold, press, publish, router, signedIn, signedOut, startingWith, toastText, type } from './helpers'; // prettier-ignore

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

const OTHER = { name: 'Karim', email: 'karim@exemple.tn', password: 'couscous1' };
/** Remplit l'écran de connexion ou d'inscription, sans l'envoyer. */
const fill = async ({ name }: { name?: string } = {}) => {
  if (name) await type(fr.auth.name, name);
  await type(fr.auth.email, MEMBER.email);
  await type(fr.auth.password, MEMBER.password);
};
/** Revient jusqu'au premier écran et rend le chemin parcouru. */
const backTrail = async (app: { getPathname: () => string }) => {
  const trail = [app.getPathname()];
  while (router().canGoBack()) {
    await act(async () => router().back());
    await advance(300);
    trail.push(app.getPathname());
  }
  return trail;
};
/** Écoute une histoire d'exemple jusqu'au bout, depuis sa fiche. */
const listenToTheEnd = async () => {
  await press(button(fr.story.play));
  await act(async () => speaker.say({ playing: false, finished: true, positionMs: 1 }));
};

describe('demander un compte', () => {
  it('une intention abandonnée ne se réveille pas à la connexion suivante', async () => {
    const app = await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    await act(async () => backend.auth.signOut());
    await press(button(fr.story.thank));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-in'));
    await press(button(fr.actions.close));
    // Plus tard, elle se connecte depuis son profil, sans raison particulière.
    await go('/auth/sign-in');
    await type(fr.auth.email, MEMBER.email);
    await type(fr.auth.password, MEMBER.password);
    await press(button(fr.auth.signIn));
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    await advance(1000);
    expect(await backend.library.thankedIds()).toEqual([]);
  });

  it('un membre n’est jamais envoyé créer un compte parce que l’application s’ouvre lentement', async () => {
    const app = await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    const { session } = useSession.getState();
    await act(async () => useSession.setState({ status: 'loading' }));
    await press(button(fr.story.save));
    expect(app.getPathname()).toBe('/story/demo-elyssa');
    await act(async () => useSession.setState({ status: 'member', session }));
    await eventually(async () => expect(await backend.library.savedIds()).toEqual(['demo-elyssa']));
  });

  it('mot de passe oublié : la démonstration dit qu’aucun message ne part, et laisse en choisir un autre', async () => {
    const app = await openApp('/auth/sign-in', { member: true });
    await act(async () => backend.auth.signOut());
    await press(button(fr.auth.forgot));
    expect(await screen.findByText(fr.auth.resetDemo)).toBeOnTheScreen();
    expect(screen.queryByText(fr.auth.resetText)).toBeNull();
    await type(fr.auth.email, MEMBER.email);
    await press(button(fr.auth.newPassword));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/new-password'));
    await type(fr.auth.newPassword, 'lablabi22');
    await press(button(fr.auth.newPasswordSave));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    await act(async () => backend.auth.signOut());
    await expect(backend.auth.signIn({ ...MEMBER, password: 'lablabi22' })).resolves.toBeUndefined();
  });
});

describe('un détour par la messagerie ou par un nouveau mot de passe', () => {
  it('« mot de passe oublié » depuis « Merci » : le merci part, et retour ne ramène pas à la connexion', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await act(async () => backend.auth.signOut());
    await go('/story/demo-elyssa');
    await press(button(fr.story.thank));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-in'));
    await press(button(fr.auth.forgot));
    await type(fr.auth.email, MEMBER.email);
    await press(button(fr.auth.newPassword));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/new-password'));
    await type(fr.auth.newPassword, 'lablabi22');
    await press(button(fr.auth.newPasswordSave));
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-elyssa'));
    await eventually(async () => expect(await backend.library.thankedIds()).toEqual(['demo-elyssa']));
    expect(await backTrail(app)).toEqual(['/story/demo-elyssa', '/']);
  });

  it('un compte confirmé par le lien reçu : l’histoire est gardée, comme demandé', async () => {
    const app = await openApp('/story/demo-elyssa');
    const signUp = jest.spyOn(backend.auth, 'signUp').mockResolvedValue('confirmEmail');
    await press(button(fr.story.save));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.auth.confirmTitle)).toBeOnTheScreen();
    signUp.mockRestore();
    // Le lien de l'e-mail rouvre l'application et connecte la personne.
    jest.spyOn(backend.auth, 'acceptLink').mockImplementation(async () => {
      await backend.auth.signUp(MEMBER);
      return 'confirmed';
    });
    await go('/auth/callback?code=abc');
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-elyssa'));
    await eventually(async () => expect(await backend.library.savedIds()).toEqual(['demo-elyssa']));
    expect(await backTrail(app)).toEqual(['/story/demo-elyssa']);
  });

  it('un « Merci » abandonné ne part pas parce qu’un lien connecte la personne plus tard', async () => {
    const app = await openApp('/story/demo-elyssa');
    await press(button(fr.story.thank));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-elyssa'));
    jest.spyOn(backend.auth, 'acceptLink').mockImplementation(async () => {
      await backend.auth.signUp(MEMBER);
      return 'confirmed';
    });
    await go('/auth/callback?code=abc');
    await signedIn();
    await advance(1500);
    expect(await backend.library.thankedIds()).toEqual([]);
  });

  it('un compte confirmé, application fermée entre-temps : le profil s’ouvre, avec un mot de bienvenue', async () => {
    jest.spyOn(backend.auth, 'acceptLink').mockImplementation(async () => {
      await backend.auth.signUp(MEMBER);
      return 'confirmed';
    });
    const app = await openApp('/auth/callback?code=abc');
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(toastText()).toBe(fr.inbox.welcome);
  });
});

describe('une réponse qui arrive après le départ de la personne', () => {
  it('connexion refermée pendant l’envoi : ni retour en trop, ni « Merci » donné malgré soi', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await act(async () => backend.auth.signOut());
    const server = hold(backend.auth, 'signIn');
    await go('/story/demo-elyssa');
    await press(button(fr.story.thank));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-in'));
    await fill();
    await press(button(fr.auth.signIn));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-elyssa'));
    await server.accept();
    await signedIn();
    await advance(1500);
    expect(app.getPathname()).toBe('/story/demo-elyssa');
    expect(await backend.library.thankedIds()).toEqual([]);
  });

  it('inscription refermée pendant l’envoi : l’écran ouvert depuis ne se ferme pas', async () => {
    const app = await openApp('/profile');
    const server = hold(backend.auth, 'signUp');
    await go('/settings');
    await go('/auth/sign-up');
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    await go('/record');
    await server.accept();
    await advance(1000);
    expect(app.getPathname()).toBe('/record');
  });
});

describe('se déconnecter', () => {
  it('ne laisse rien de personnel, ni en mémoire, ni sur l’appareil, et arrête l’écoute', async () => {
    await openApp('/', { member: true });
    const secret = await publish({ title: 'Mon secret', visibility: 'private' });
    await go(`/story/${secret.id}`);
    await press(button(fr.story.play));
    await act(async () => speaker.say({ positionMs: 9000 }));
    await go('/settings');
    // Le cache s'écrit sur l'appareil avec deux secondes de retard.
    await advance(3000);
    expect(await AsyncStorage.getItem('hkeya.cache')).toContain('Mon secret');

    await press(button(fr.settings.signOut));
    await waitFor(() => expect(useSession.getState().status).toBe('guest'));
    expect(usePlayer.getState().story).toBeNull();
    expect(useGuestProgress.getState().entries).toEqual([]);
    expect(useUnsent.getState().entries).toEqual([]);
    const known = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => [q.queryKey[0] === 'me' && q.state.data, q.state.data]),
    );
    expect(known).not.toContain('Mon secret');
    // Tout de suite : l'application peut être fermée avant la prochaine écriture du cache.
    expect((await AsyncStorage.getItem('hkeya.cache')) ?? '').not.toContain('Mon secret');
    await advance(3000);
    expect((await AsyncStorage.getItem('hkeya.cache')) ?? '').not.toContain('Mon secret');
  });

  it('une écoute qui n’avait pas pu partir ne reste pas sur l’appareil', async () => {
    await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    jest.spyOn(backend.library, 'saveProgress').mockRejectedValue(new AppError('network'));
    await listenToTheEnd();
    expect(useUnsent.getState().entries).toHaveLength(1);
    await go('/settings');
    await press(button(fr.settings.signOut));
    await waitFor(() => expect(useSession.getState().status).toBe('guest'));
    expect(useUnsent.getState()).toMatchObject({ userId: null, entries: [] });
    expect((await AsyncStorage.getItem(UNSENT_KEY)) ?? '').not.toContain('demo-elyssa');
  });

  it('ni la liste des histoires écoutées, ni les choix de publication ne restent sur l’appareil', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await go('/story/demo-harissa');
    await listenToTheEnd();
    await eventually(async () => expect(await backend.library.progress()).toHaveLength(1));
    await act(async () => usePreferences.getState().set({ lastPublish: { lang: 'tn', region: 'kebili' } }));
    await go('/settings');
    await advance(3000);
    await press(button(fr.settings.signOut));
    await signedOut();
    await advance(6000);
    // La clé d'une telle liste porte les identifiants : elle dirait encore ce que la personne a écouté.
    const cache = (await AsyncStorage.getItem('hkeya.cache')) ?? '';
    expect(/"ids",\["demo-harissa/.test(cache)).toBe(false);
    expect(await AsyncStorage.getItem('hkeya.preferences')).not.toContain('kebili');
  });

  it('ni l’adresse ni le mot de passe ne restent en mémoire une fois l’écran fermé', async () => {
    const app = await openApp('/profile');
    await press(button(fr.profile.signUp));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    await signedIn();
    await advance(1000);
    const memory = JSON.stringify(queryClient.getMutationCache().getAll().map((m) => m.state.variables ?? null)); // prettier-ignore
    expect(memory).not.toContain(MEMBER.password);
    expect(memory).not.toContain(MEMBER.email);
  });

  it('un « Garder » refusé après le départ ne réécrit pas la liste du compte', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await act(async () => backend.library.setSaved('demo-harissa', true));
    await go('/story/demo-elyssa');
    await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual(['demo-harissa']));
    const server = hold(backend.library, 'setSaved');
    await press(button(fr.story.save));
    await go('/settings');
    await press(button(fr.settings.signOut));
    await signedOut();
    await server.refuse(new AppError('network'));
    await advance(5000);
    expect(queryClient.getQueryData(keys.saved)).toBeUndefined();
    expect((await AsyncStorage.getItem('hkeya.cache')) ?? '').not.toContain('["me","saved"]');
  });

  it('une écoute relue du disque après une session finie ne reste pas non plus', async () => {
    await openApp('/profile');
    const entry = { storyId: 'demo-elyssa', positionMs: 0, completedAt: null, updatedAt: '2026-12-24T10:00:00.000Z' };
    await act(async () => useUnsent.setState({ userId: 'leila', entries: [entry] }));
    await act(async () => useSession.setState({ status: 'loading', session: null }));
    await act(async () => useSession.setState({ status: 'guest', session: null }));
    expect(useUnsent.getState().entries).toEqual([]);
  });

  it('une file d’écoutes relue du disque après la session ne revient à personne', async () => {
    await openApp('/profile');
    await signedOut();
    const entry = { storyId: 'demo-elyssa', positionMs: 0, completedAt: null, updatedAt: '2026-12-24T10:00:00.000Z' };
    await AsyncStorage.setItem(UNSENT_KEY, JSON.stringify({ state: { userId: 'leila', entries: [entry] }, version: 1 })); // prettier-ignore
    await act(async () => void (await useUnsent.persist.rehydrate()));
    expect(useUnsent.getState().entries).toEqual([]);
  });

  it('fonctionne aussi pour une session finie pendant que l’application était fermée', async () => {
    await openApp('/', { member: true });
    await advance(3000);
    const kept = await AsyncStorage.getItem('hkeya.cache');
    expect(kept).toContain('"me"');
    await openApp('/');
    queryClient.setQueryData(keys.saved, ['demo-elyssa']);
    await act(async () => useSession.setState({ status: 'loading', session: null }));
    const { watchSession } = jest.requireActual('@/features/auth/session') as typeof import('@/features/auth/session');
    await act(async () => void watchSession());
    await waitFor(() => expect(useSession.getState().status).toBe('guest'));
    expect(queryClient.getQueryData(keys.saved)).toBeUndefined();
  });

  it('une session illisible vaut une session absente', async () => {
    jest.spyOn(backend.auth, 'session').mockRejectedValue(new Error('trousseau verrouillé'));
    await openApp('/profile');
    expect(await screen.findByText(fr.profile.guestTitle)).toBeOnTheScreen();
  });

  it('l’adresse, les notifications et les personnes bloquées ne touchent jamais le disque', async () => {
    await openApp('/profile', { member: true });
    await screen.findByRole('header', { name: MEMBER.name });
    await advance(3000);
    const everything = (await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()))
      .filter(([key]) => key !== 'hkeya.demo.v1')
      .flat()
      .join(' ');
    expect(everything).toContain('hkeya.cache');
    expect(everything).not.toContain(MEMBER.email);
    expect([keys.profile, keys.inbox, keys.blocked, keys.server, ['auth', 'link', 'x']].filter(isPersistable)).toEqual(
      [],
    );
    expect([keys.saved, keys.progress, keys.today('2026-12-24', 'fr')].every(isPersistable)).toBe(true);
  });
});

describe('le mur suit le compte', () => {
  it('l’écoute d’un membre arrive sur son compte, celle d’un visiteur n’y passe qu’une fois', async () => {
    await openApp('/story/demo-elyssa');
    await listenToTheEnd();
    expect(useGuestProgress.getState().entries).toHaveLength(1);
    await act(async () => void (await backend.auth.signUp(MEMBER)));
    await eventually(async () => expect(await backend.library.progress()).toHaveLength(1));
    expect(useGuestProgress.getState().entries).toEqual([]);

    await go('/story/demo-harissa');
    await listenToTheEnd();
    await eventually(async () =>
      expect((await backend.library.progress()).map((p) => p.storyId).sort()).toEqual(['demo-elyssa', 'demo-harissa']),
    );
    expect(useUnsent.getState().entries).toEqual([]);

    // Une autre personne ouvre un compte sur le même téléphone : son mur est nu.
    await act(async () => backend.auth.signOut());
    await act(async () => void (await backend.auth.signUp(OTHER)));
    await advance(500);
    expect(await backend.library.progress()).toEqual([]);
  });

  it('l’envoi de Leila qui répond après la connexion de Karim ne garnit pas le mur de Karim', async () => {
    await openApp('/story/demo-elyssa', { member: true });
    await signedIn();
    const server = hold(backend.library, 'saveProgress');
    await listenToTheEnd();
    await act(async () => backend.auth.signOut());
    await act(async () => void (await backend.auth.signUp(OTHER)));
    await go('/wall');
    await eventually(() => expect(queryClient.getQueryData(keys.progress)).toEqual([]));
    // Même le serveur la refuserait : elle dit de qui elle vient.
    await server.accept();
    await advance(1000);
    expect(queryClient.getQueryData(keys.progress)).toEqual([]);
    expect(await backend.library.progress()).toEqual([]);
  });

  it('un envoi accepté avant le départ de Leila, et dont la réponse traîne, ne s’écrit pas chez Karim', async () => {
    await openApp('/story/demo-elyssa', { member: true });
    await signedIn();
    let answer = () => {};
    jest.spyOn(backend.library, 'saveProgress').mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await listenToTheEnd();
    await act(async () => backend.auth.signOut());
    await act(async () => void (await backend.auth.signUp(OTHER)));
    await go('/wall');
    await eventually(() => expect(queryClient.getQueryData(keys.progress)).toEqual([]));
    await act(async () => answer());
    await advance(1000);
    expect(queryClient.getQueryData(keys.progress)).toEqual([]);
  });

  it('une histoire finie sans réseau garde son carreau, et le compte le reçoit au retour du réseau', async () => {
    await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    const send = jest.spyOn(backend.library, 'saveProgress').mockRejectedValue(new AppError('network'));
    await listenToTheEnd();
    await go('/wall');
    expect(await screen.findByText(fr.wall.count(1))).toBeOnTheScreen();
    expect(useUnsent.getState().entries).toHaveLength(1);

    send.mockRestore();
    expect(await backend.library.progress()).toEqual([]);
    await act(async () => onlineManager.setOnline(false));
    await act(async () => onlineManager.setOnline(true));
    await eventually(async () => expect(await backend.library.progress()).toHaveLength(1));
    await act(async () => void (await queryClient.invalidateQueries()));
    expect(await screen.findByText(fr.wall.count(1))).toBeOnTheScreen();
  });

  it('sans réseau, le mur montre les carreaux déjà reçus au lieu d’une page d’erreur', async () => {
    await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    await listenToTheEnd();
    jest.spyOn(backend.stories, 'byIds').mockRejectedValue(new AppError('network'));
    await go('/wall');
    await advance(8000);
    expect(await screen.findByText(fr.errors.offlineBanner)).toBeOnTheScreen();
    expect(screen.queryByText(fr.errors.title)).toBeNull();
    expect(await screen.findByRole('link', { name: startingWith('La peau de bœuf') })).toBeOnTheScreen();
  });

  it('range les carreaux dans l’ordre où on les a gagnés, et ne propose pas de reprendre une histoire finie', async () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString();
    const [first, second, started] = (await backend.stories.list({})).items as [Story, Story, Story];
    await openApp('/wall');
    await act(async () =>
      useGuestProgress.setState({
        entries: [
          // La première, réécoutée depuis : le carreau garde sa place et l'histoire reste finie.
          { storyId: first.id, positionMs: 20_000, completedAt: at(1), updatedAt: at(9) },
          { storyId: started.id, positionMs: 12_000, completedAt: null, updatedAt: at(7) },
          { storyId: second.id, positionMs: 0, completedAt: at(5), updatedAt: at(5) },
        ],
      }),
    );
    expect(await screen.findByText(fr.wall.count(2))).toBeOnTheScreen();
    const names = (await screen.findAllByRole('link')).map((link) => String(link.props.accessibilityLabel));
    expect(names).toEqual([first, second, started].map((s) => expect.stringContaining(s.title)));
  });

  it.each([
    ['liste déjà reçue', true],
    ['liste jamais reçue', false],
  ])('« Garder » refusé par le serveur revient en arrière : %s', async (_case, loaded) => {
    if (!loaded) jest.spyOn(backend.library, 'savedIds').mockRejectedValue(new AppError('network'));
    await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    if (loaded) await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual([]));
    // La coupure vaut aussi pour la relecture : rien d'autre que le retour en arrière ne corrigera l'écran.
    jest.spyOn(backend.library, 'savedIds').mockRejectedValue(new AppError('network'));
    jest.spyOn(backend.library, 'setSaved').mockRejectedValue(new AppError('network'));
    await press(button(fr.story.save));
    expect(await screen.findByText(fr.errors.network)).toBeOnTheScreen();
    expect(await button(fr.story.save)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: fr.story.saved })).toBeNull();
  });
});

describe('brouillons', () => {
  it('chacun ne voit que les siens, et ceux enregistrés sans compte', async () => {
    await openApp('/profile', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    const { userId } = useSession.getState().session!;
    await draft({ title: 'À moi' }, { id: 'a', userId });
    await draft({ title: 'À un autre compte' }, { id: 'b', userId: 'quelqu-un-d-autre' });
    await draft({ title: 'Sans compte' }, { id: 'c' });
    expect(await screen.findByText('À moi')).toBeOnTheScreen();
    expect(await screen.findByText('Sans compte')).toBeOnTheScreen();
    expect(screen.queryByText('À un autre compte')).toBeNull();
    await go('/publish/b');
    expect(await screen.findByText(fr.errors.audio)).toBeOnTheScreen();
  });

  it('effacer un brouillon efface sa voix ; supprimer son compte efface les siens', async () => {
    await openApp('/profile', { member: true });
    await waitFor(() => expect(useSession.getState().status).toBe('member'));
    const { userId } = useSession.getState().session!;
    await draft({ title: 'Premier' }, { id: 'a', userId });
    await draft({ title: 'Second' }, { id: 'b', userId });
    await press(button(startingWith(`${fr.record.draftDelete}, Premier`)));
    await press(button(fr.record.draftDelete));
    await eventually(() => expect(recordings.uri('a.m4a')).rejects.toThrow());
    expect(await recordings.uri('b.m4a')).toEqual(expect.any(String));

    await go('/settings');
    await press(button(fr.settings.deleteAccount));
    await type(fr.settings.deleteType(fr.settings.deleteWord), 'Supprimer');
    await press(button(fr.settings.deleteConfirm));
    await eventually(() => expect(useDrafts.getState().drafts).toEqual([]));
    await expect(recordings.uri('b.m4a')).rejects.toThrow();
  });

  it('en derja, le mot de suppression s’accepte avec ou sans signe de redoublement', async () => {
    const { messages: tn } = LOCALES.tn;
    await openApp('/settings', { member: true, locale: 'tn' });
    await press(button(tn.settings.deleteAccount));
    const field = tn.settings.deleteType(tn.settings.deleteWord);
    await type(field, 'فسّخ');
    expect(await button(tn.settings.deleteConfirm)).toBeEnabled();
    // Fermer efface le mot : il ne doit pas attendre la prochaine ouverture.
    await press(button(tn.actions.cancel));
    await advance(500);
    await press(button(tn.settings.deleteAccount));
    expect(await button(tn.settings.deleteConfirm)).toBeDisabled();
  });
});
