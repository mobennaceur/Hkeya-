import { act, screen, waitFor } from '@testing-library/react-native';
import * as Audio from 'expo-audio';
import { AppState, type AppStateStatus } from 'react-native';

import { useSession } from '@/features/auth/session';
import { usePlayer } from '@/features/player/store';
import { useDrafts } from '@/features/record/drafts';
import { questionAt } from '@/features/stories/question';
import { backend } from '@/services';
import { queryClient } from '@/services/query';
import { recordings } from '@/services/recordings';

import { openApp, speaker } from './app';
import { advance, button, draft, eventually, fr, go, press, publish, router, type } from './helpers';

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

/** Micro factice : il avance avec l'horloge simulée tant que personne ne le coupe. */
const mockMic = { isRecording: false, durationMillis: 0, metering: -20, uri: null as string | null };
const mockRecorder = {
  get uri() {
    return mockMic.uri;
  },
  getStatus: () => ({ ...mockMic }),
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
  }),
};
jest.mock('expo-audio', () => ({
  AudioQuality: { HIGH: 96 },
  IOSOutputFormat: { MPEG4AAC: 'aac ' },
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: () => ({ play: () => undefined, pause: () => undefined, seekTo: async () => undefined }),
  useAudioPlayerStatus: () => ({ playing: false, didJustFinish: false, currentTime: 0 }),
  useAudioRecorder: () => mockRecorder,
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
  Object.assign(mockMic, { isRecording: false, durationMillis: 0, uri: null });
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
