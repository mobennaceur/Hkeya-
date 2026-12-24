import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react-native';

import { useSession } from '@/features/auth/session';
import { UNSENT_KEY, useGuestProgress, useUnsent } from '@/features/library/progress';
import { usePlayer } from '@/features/player/store';
import { useDrafts } from '@/features/record/drafts';
import { LOCALES } from '@/i18n';
import type { Story } from '@/lib/domain';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { isPersistable, keys, queryClient } from '@/services/query';
import { recordings } from '@/services/recordings';

import { MEMBER, openApp, speaker } from './app';
import { advance, button, draft, eventually, fr, go, press, publish, startingWith, type } from './helpers';

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

const OTHER = { name: 'Karim', email: 'karim@exemple.tn', password: 'couscous1' };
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
    await type(fr.auth.email, MEMBER.email);
    await press(button(fr.auth.resetSend));
    expect(await screen.findByText(fr.auth.resetDemo)).toBeOnTheScreen();
    await press(button(fr.auth.newPassword));
    await type(fr.auth.newPassword, 'lablabi22');
    await press(button(fr.auth.newPasswordSave));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    await act(async () => backend.auth.signOut());
    await expect(backend.auth.signIn({ ...MEMBER, password: 'lablabi22' })).resolves.toBeUndefined();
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
