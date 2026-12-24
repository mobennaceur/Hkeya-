import { act, screen, waitFor } from '@testing-library/react-native';
import * as Audio from 'expo-audio';
import { AppState, type AppStateStatus } from 'react-native';

import { useSession } from '@/features/auth/session';
import { usePlayer } from '@/features/player/store';
import { useDrafts } from '@/features/record/drafts';
import { questionAt } from '@/features/stories/question';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { queryClient } from '@/services/query';
import { recordings } from '@/services/recordings';

import { mockAudioEngine, openApp, speaker } from './app';
import { advance, button, draft, eventually, fr, go, hold, press, publish, radio, router, signedIn, startingWith, toastText, type } from './helpers'; // prettier-ignore

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

/** Micro factice : il avance avec l'horloge simulée tant que personne ne le coupe. L'écran fermé, il n'existe plus. */
const mockMic = {
  isRecording: false,
  durationMillis: 0,
  metering: -20,
  uri: null as string | null,
  gone: false,
  slow: 0,
};
const mockAlive = () => {
  if (mockMic.gone) throw new Error('Unable to find the native shared object associated with given JavaScript object');
};
const mockRecorder = {
  get uri() {
    mockAlive();
    return mockMic.uri;
  },
  getStatus: () => (mockAlive(), { ...mockMic }),
  prepareToRecordAsync: jest.fn(async () => {
    Object.assign(mockMic, { durationMillis: 0, uri: 'file:///cache/prise.m4a' });
  }),
  record: jest.fn(() => {
    mockMic.isRecording = true;
  }),
  pause: jest.fn(() => {
    mockMic.isRecording = false;
  }),
  stop: jest.fn(async () => {
    Object.assign(mockMic, { isRecording: false, durationMillis: 0 });
    if (mockMic.slow) await new Promise((resolve) => setTimeout(resolve, mockMic.slow));
  }),
};
jest.mock('expo-audio', () => ({
  AudioQuality: { HIGH: 96 },
  IOSOutputFormat: { MPEG4AAC: 'aac ' },
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: () => ({ play: () => undefined, pause: () => undefined, seekTo: async () => undefined }),
  useAudioPlayerStatus: () => ({ playing: false, didJustFinish: false, currentTime: 0 }),
  useAudioRecorder: () => {
    jest.requireActual<typeof import('react')>('react').useEffect(() => {
      mockMic.gone = false;
      return () => {
        mockMic.gone = true;
      };
    }, []);
    return mockRecorder;
  },
  getRecordingPermissionsAsync: jest.fn(),
  requestRecordingPermissionsAsync: jest.fn(),
}));

const allow = (over = {}) => {
  const answer = { granted: true, canAskAgain: true, status: 'granted', expires: 'never', ...over };
  jest.mocked(Audio.getRecordingPermissionsAsync).mockResolvedValue(answer as never);
  jest.mocked(Audio.requestRecordingPermissionsAsync).mockResolvedValue(answer as never);
};
const speak = async (seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) {
    if (mockMic.isRecording) mockMic.durationMillis += 100;
    await advance(100);
  }
};
const drafts = () => useDrafts.getState().drafts;

beforeEach(() => {
  Object.assign(mockMic, { isRecording: false, durationMillis: 0, uri: null, gone: false, slow: 0 });
  allow();
});
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

describe('enregistrer', () => {
  it('coupe l’histoire en cours, garde la prise en brouillon et mène à la publication', async () => {
    const app = await openApp('/story/demo-elyssa');
    await press(button(fr.story.play));
    await act(async () => speaker.say({ positionMs: 2000 }));
    await go('/record?q=3');
    expect(await screen.findByRole('header', { name: questionAt(fr, 3) })).toBeOnTheScreen();
    await press(button(fr.record.start));
    await screen.findByText(fr.record.listening);
    expect(usePlayer.getState().story).toBeNull();
    await speak(4);
    await press(button(fr.record.finish));
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/publish\//));
    expect(drafts()).toMatchObject([{ durationMs: 4000, question: questionAt(fr, 3), asked: 3, userId: null }]);

    // Refaire la prise repose la même question.
    await press(button(fr.publish.redo));
    await press(button(fr.record.discard));
    await waitFor(() => expect(app.getPathname()).toBe('/record'));
    expect(await screen.findByRole('header', { name: questionAt(fr, 3) })).toBeOnTheScreen();
    expect(drafts()).toEqual([]);
  });

  it('quitter au milieu : le micro se tait, puis trois choix ; garder en brouillon', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    await press(button(fr.actions.close));
    expect(mockMic.isRecording).toBe(false);
    expect(await screen.findByText(fr.record.leaveText)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/record');

    // Continuer reprend là où l'on en était.
    await press(button(fr.record.leaveContinue));
    expect(mockMic.isRecording).toBe(true);
    await speak(1);
    await press(button(fr.actions.close));
    await press(button(fr.record.leaveKeep));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(await screen.findByText(fr.publish.draftSaved)).toBeOnTheScreen();
    expect(drafts()).toMatchObject([{ durationMs: 6000 }]);
    expect(await screen.findByText(fr.record.drafts)).toBeOnTheScreen();
  });

  it('quitter au milieu : effacer', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    await press(button(fr.actions.close));
    await press(button(fr.record.discardLeave));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(drafts()).toEqual([]);
  });

  it('le geste retour et le bouton d’Android posent la même question', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    await act(async () => router().back());
    expect(await screen.findByText(fr.record.leaveText)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/record');
    expect(mockMic.isRecording).toBe(false);
  });

  it('« Terminer », puis la croix pendant que la prise se range : elle attend dans les brouillons', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(30);
    mockMic.slow = 400;
    await press(button(fr.record.finish));
    await press(button(fr.actions.close));
    // Le micro s'arrête encore : fermer maintenant emporterait l'enregistreur, et la voix avec lui.
    expect(app.getPathname()).toBe('/record');
    await advance(1000);
    expect(app.getPathname()).toBe('/profile');
    expect(drafts()).toMatchObject([{ durationMs: 30_000 }]);
    expect(toastText()).toBe(fr.publish.draftSaved);
  });

  it('le geste retour pendant que la prise se range attend lui aussi', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    mockMic.slow = 400;
    await press(button(fr.record.finish));
    await act(async () => router().back());
    expect(app.getPathname()).toBe('/record');
    await advance(1000);
    expect(app.getPathname()).toBe('/profile');
    expect(drafts()).toMatchObject([{ durationMs: 5000 }]);
  });

  it('un autre écran ouvert pendant le rangement n’est pas remplacé par la publication', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    mockMic.slow = 400;
    await press(button(fr.record.finish));
    // Une notification touchée, un lien ouvert.
    await go('/story/demo-elyssa');
    await advance(1000);
    expect(app.getPathname()).toBe('/story/demo-elyssa');
    expect(drafts()).toHaveLength(1);
    expect(toastText()).toBe(fr.publish.draftSaved);
  });

  it('un rangement raté s’explique, l’écran reste, et la prise suivante mène bien à la publication', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(5);
    await press(button(fr.actions.close));
    jest.mocked(recordings.keep).mockRejectedValueOnce(new Error('plus de place'));
    await press(button(fr.record.leaveKeep));
    expect(await screen.findByText(fr.record.failed)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/record');
    await press(button(fr.record.start));
    await speak(5);
    await press(button(fr.record.finish));
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/publish\//));
  });

  it('une prise de moins de trois secondes se quitte sans question', async () => {
    const app = await openApp('/profile');
    await go('/record');
    await press(button(fr.record.start));
    await speak(1);
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(drafts()).toEqual([]);
  });

  it('dix minutes : la prise est gardée, et la personne sait pourquoi elle s’est arrêtée', async () => {
    const app = await openApp('/record');
    await press(button(fr.record.start));
    await speak(1);
    mockMic.durationMillis = 599_900;
    await speak(1);
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/publish\//));
    expect(await screen.findByText(fr.record.limitReached)).toBeOnTheScreen();
    expect(drafts()).toMatchObject([{ durationMs: 600_000 }]);
  });

  it('sans micro autorisé, dit pourquoi, et reprend seul au retour des réglages', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => undefined } as never;
    });
    allow({ granted: false, canAskAgain: false });
    await openApp('/record');
    await press(button(fr.record.start));
    expect(await button(fr.record.micSettings)).toBeOnTheScreen();
    allow();
    await act(async () => listeners.forEach((l) => l('active')));
    expect(await button(fr.record.start)).toBeOnTheScreen();
  });

  it('une application passée derrière une autre s’arrête sans perdre la prise', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => undefined } as never;
    });
    await openApp('/record');
    await press(button(fr.record.start));
    await speak(4);
    await act(async () => listeners.forEach((l) => l('background')));
    expect(mockMic.isRecording).toBe(false);
    expect(await screen.findByText(fr.record.interrupted)).toBeOnTheScreen();
    await press(button(fr.record.resume));
    await speak(2);
    expect(await screen.findByText('0:06')).toBeOnTheScreen();
    expect(screen.queryByText(fr.record.interrupted)).toBeNull();
  });
});

describe('publier', () => {
  it('pendant l’envoi, rien ne peut effacer ce qui est en train de paraître', async () => {
    const app = await openApp('/', { member: true });
    await draft({ title: 'En route', theme: 'bhar' });
    const { publish: send } = backend.stories;
    let arrive = () => {};
    jest
      .spyOn(backend.stories, 'publish')
      .mockImplementation((input) => new Promise((resolve) => (arrive = () => resolve(send(input)))));
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    expect(await button(fr.publish.redo)).toBeDisabled();
    await act(async () => arrive());
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/story\//));
    // La voix appartient maintenant à l'histoire : retirer le brouillon ne l'efface pas.
    expect(await recordings.uri('prise-1.m4a')).toEqual(expect.any(String));
  });

  it('un envoi parti pendant que la question « Effacer ? » est à l’écran l’emporte', async () => {
    const app = await openApp('/', { member: true });
    await draft({ title: 'Plus rapide', theme: 'bhar' });
    const { publish: send } = backend.stories;
    let arrive = () => {};
    jest
      .spyOn(backend.stories, 'publish')
      .mockImplementation((input) => new Promise((resolve) => (arrive = () => resolve(send(input)))));
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    // Session encore inconnue : l'envoi attend de savoir, la personne a le temps d'ouvrir la question.
    const { status, session } = useSession.getState();
    await act(async () => useSession.setState({ status: 'loading', session: null }));
    await press(button(fr.publish.submitPublic));
    await press(button(fr.publish.redo));
    await act(async () => useSession.setState({ status, session }));
    await press(button(fr.record.discard));
    expect(drafts()).toHaveLength(1);
    await act(async () => arrive());
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/story\//));
    expect(await recordings.uri('prise-1.m4a')).toEqual(expect.any(String));
  });

  it('quitter l’écran pendant l’envoi : l’histoire paraît, et on le dit là où est la personne', async () => {
    const app = await openApp('/', { member: true });
    await draft({ title: 'Partie sans moi', theme: 'bhar' });
    const { publish: send } = backend.stories;
    let arrive = () => {};
    jest
      .spyOn(backend.stories, 'publish')
      .mockImplementation((input) => new Promise((resolve) => (arrive = () => resolve(send(input)))));
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    await act(async () => arrive());
    expect(await screen.findByText(fr.publish.published)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
    expect(drafts()).toEqual([]);
  });

  it('un envoi refusé après avoir quitté l’écran se dit, et le brouillon reste', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await draft({ title: 'Partie sans moi', theme: 'bhar' });
    const server = hold(backend.stories, 'publish');
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    // Ni « brouillon gardé », ni silence : l'histoire est en route.
    expect(toastText()).toBe(fr.publish.sending);
    await advance(8000);
    await server.refuse(new AppError('dailyLimit'));
    expect(toastText()).toBe(fr.errors.dailyLimit);
    expect(drafts()).toHaveLength(1);
  });

  it('un brouillon en route ne se reprend ni ne s’efface depuis le profil', async () => {
    const app = await openApp('/profile', { member: true });
    await signedIn();
    await draft({ title: 'Je change d’avis', theme: 'bhar' });
    const server = hold(backend.stories, 'publish');
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(await button(startingWith(`${fr.publish.sending}, Je change`))).toBeDisabled();
    expect(screen.queryByRole('button', { name: startingWith(fr.record.draftDelete) })).toBeNull();
    await server.accept();
    expect(await screen.findByRole('link', { name: startingWith('Je change d’avis') })).toBeOnTheScreen();
    expect(drafts()).toEqual([]);
  });

  it('l’écran rouvert par un lien pendant l’envoi ne permet ni de renvoyer, ni d’effacer', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await draft({ title: 'Une seule fois', theme: 'bhar' });
    const server = hold(backend.stories, 'publish');
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    await go('/publish/prise-1');
    expect(await button(fr.publish.redo)).toBeDisabled();
    await server.accept();
    expect(await backend.stories.mine()).toHaveLength(1);
    expect(server.waiting).toEqual([]);
  });

  it('réponse perdue, puis « moi uniquement » : l’histoire déjà arrivée ne reste pas publique', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await draft({ title: 'Secret de famille', theme: 'dhikra' });
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    const { publish: send } = backend.stories;
    jest.spyOn(backend.stories, 'publish').mockImplementationOnce(async (input) => {
      await send(input);
      throw new AppError('network');
    });
    await press(button(fr.publish.submitPublic));
    expect(await screen.findByText(fr.publish.draftKept)).toBeOnTheScreen();
    await press(radio(startingWith(fr.publish.whoPrivate)));
    await press(button(fr.publish.submitPrivate));
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/story\//));
    expect(await backend.stories.mine()).toMatchObject([{ title: 'Secret de famille', visibility: 'private' }]);
  });

  it('réécouter sa prise n’efface pas la panne d’une histoire : « Écouter » la recharge vraiment', async () => {
    await openApp('/', { member: true });
    await draft({ title: 'Ma prise', theme: 'bhar' });
    await go('/story/demo-elyssa');
    const audio = jest.spyOn(backend.stories, 'audio').mockRejectedValueOnce(new AppError('network'));
    await press(button(fr.story.play));
    await eventually(() => expect(usePlayer.getState().status).toBe('error'));
    audio.mockRestore();
    await go('/publish/prise-1');
    await eventually(async () => expect(await button(fr.publish.listen)).toBeEnabled());
    await press(button(fr.publish.listen));
    expect(usePlayer.getState().status).toBe('error');
    await press(button(fr.actions.close));
    mockAudioEngine.audioEngine.load.mockClear();
    await press(screen.findAllByRole('button', { name: fr.story.play }).then((all) => all[0]!));
    await eventually(() => expect(mockAudioEngine.audioEngine.load).toHaveBeenCalled());
  });

  it('ce qui s’écrit se garde au fil de la frappe, même si l’on part aussitôt', async () => {
    await openApp('/profile', { member: true });
    await draft();
    await go('/publish/prise-1');
    await type(fr.publish.titleLabel, 'Le train de sept heures');
    await advance(700);
    expect(drafts()[0]).toMatchObject({ touched: true, form: { title: 'Le train de sept heures' } });
    await type(fr.publish.summaryLabel, 'À la gare');
    await press(button(fr.actions.close));
    await waitFor(() => expect(drafts()[0]!.form.summary).toBe('À la gare'));
  });

  it('fermer sans publier dit où retrouver son travail', async () => {
    const app = await openApp('/profile', { member: true });
    await draft();
    await go('/publish/prise-1');
    await screen.findByLabelText(fr.publish.titleLabel);
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(await screen.findByText(fr.publish.draftSaved)).toBeOnTheScreen();
  });

  it('supprimer une histoire supprime sa voix', async () => {
    await openApp('/', { member: true });
    const story = await publish({ recording: await recordings.keep('file:///x.m4a', 'a-effacer') });
    await backend.stories.remove(story.id);
    await eventually(() => expect(recordings.uri('a-effacer.m4a')).rejects.toThrow());
  });
});
