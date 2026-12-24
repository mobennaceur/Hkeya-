import { act } from '@testing-library/react-native';

import { useGuestProgress } from '@/features/library/progress';
import { player, usePlayer } from '@/features/player/store';
import type { Story } from '@/lib/domain';
import { backend } from '@/services';
import { audioEngine } from '@/services/audio/engine';

/**
 * Le vrai moteur, sur un lecteur natif factice qui en reproduit deux défauts : un déplacement demandé avant que le son soit
 * prêt se perd, et un lecteur fermé continue d'envoyer ses états.
 */
interface NativePlayer {
  isLoaded: boolean;
  at: number;
  locked: boolean;
  seeks: number[];
  tell(over?: object): void;
}
const mockPlayers: NativePlayer[] = [];
const mockNative = { slowSeek: false, seekDone: () => {}, holdMode: false, modeSet: () => {}, loadsAtOnce: true };
function mockCreate() {
  const listeners = new Set<(status: object) => void>();
  const p = {
    isLoaded: false,
    at: 0,
    locked: false,
    seeks: [] as number[],
    playing: false,
    play: () => void (p.playing = true),
    pause: () => void (p.playing = false),
    replace: () => void Object.assign(p, { isLoaded: mockNative.loadsAtOnce, at: 0 }),
    seekTo: async (seconds: number) => {
      p.seeks.push(seconds);
      if (!p.isLoaded) return;
      if (mockNative.slowSeek) await new Promise<void>((resolve) => (mockNative.seekDone = resolve));
      p.at = seconds;
    },
    setPlaybackRate: () => undefined,
    remove: () => undefined,
    setActiveForLockScreen: (on: boolean) => void (p.locked = on),
    clearLockScreenControls: () => void (p.locked = false),
    addListener: (_event: string, listener: (status: object) => void) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    tell: (over = {}) =>
      act(() =>
        listeners.forEach(
          (listener) =>
          listener({
            playing: p.playing, isBuffering: false, currentTime: p.at, didJustFinish: false, playbackRate: 1, error: null, isLoaded: p.isLoaded,
            ...over,
          }), // prettier-ignore
        ),
      ),
  };
  mockPlayers.push(p);
  return p;
}
jest.mock('expo-audio', () => ({
  setAudioModeAsync: () =>
    mockNative.holdMode ? new Promise<void>((resolve) => (mockNative.modeSet = resolve)) : Promise.resolve(),
  createAudioPlayer: () => mockCreate(),
}));

const state = () => usePlayer.getState();
const native = () => mockPlayers.at(-1)!;
let stories: readonly Story[];
beforeAll(async () => {
  stories = (await backend.stories.list({})).items;
  player.connect(audioEngine);
});
beforeEach(() => {
  player.close();
  mockPlayers.length = 0;
  Object.assign(mockNative, { slowSeek: false, holdMode: false, loadsAtOnce: true });
  useGuestProgress.setState({ entries: [] });
});
afterEach(() => jest.useRealTimers());

it('la panne tardive d’un lecteur fermé n’est pas celle de l’histoire suivante', async () => {
  const [a, b] = stories as [Story, Story];
  await player.open(a);
  const closed = native();
  player.close();
  await player.open(b);
  native().tell({ currentTime: 5 });
  expect(state()).toMatchObject({ status: 'playing' });
  closed.tell({ error: 'The request timed out.' });
  expect(state()).toMatchObject({ status: 'playing', cause: null });
  expect(state().story?.id).toBe(b.id);
});

it('fermer pendant le réglage du son ne laisse aucun lecteur sur l’écran verrouillé', async () => {
  mockNative.holdMode = true;
  const opening = player.open(stories[0]!);
  await act(async () => undefined);
  player.close();
  mockNative.modeSet();
  await act(() => opening);
  expect(state().story).toBeNull();
  expect(mockPlayers.some((p) => p.locked)).toBe(false);
});

it.each([
  ['en 3 secondes', 3000],
  ['en 10 secondes, plus que la patience du moteur', 10_000],
])('reprendre à 0:40 quand le son arrive %s : l’endroit ne se perd pas', async (_case, delay) => {
  jest.useFakeTimers();
  Object.assign(mockNative, { loadsAtOnce: false, slowSeek: true });
  const [story] = stories as [Story];
  const updatedAt = new Date(Date.now() - 60_000).toISOString();
  useGuestProgress.setState({ entries: [{ storyId: story.id, positionMs: 40_000, completedAt: null, updatedAt }] });
  const saved = () => useGuestProgress.getState().entries.find((e) => e.storyId === story.id)!;
  const opening = player.open(story);
  await act(async () => void (await jest.advanceTimersByTimeAsync(delay)));

  const p = native();
  p.isLoaded = true;
  p.tell();
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)));
  // Le déplacement est demandé une fois, et prend son temps : d'ici là, le lecteur dit encore « zéro ».
  expect(p.seeks).toEqual([40]);
  p.tell({ playing: true, currentTime: 0.25 });
  expect(saved().positionMs).toBe(40_000);
  mockNative.seekDone();
  await act(() => opening);
  await act(async () => undefined);
  p.at += 0.5;
  p.tell({ playing: true });
  expect(state()).toMatchObject({ status: 'playing', positionMs: 40_500 });
  expect(saved().positionMs).toBeGreaterThanOrEqual(40_000);
});

it('un curseur déplacé pendant l’attente remplace la reprise prévue', async () => {
  jest.useFakeTimers();
  mockNative.loadsAtOnce = false;
  const [story] = stories as [Story];
  const opening = player.open(story, { fromMs: 40_000 });
  await act(async () => void (await jest.advanceTimersByTimeAsync(9000)));
  await act(() => opening);
  const moving = player.seek(12_000);
  await act(async () => void (await jest.advanceTimersByTimeAsync(9000)));
  await act(() => moving);
  const p = native();
  p.isLoaded = true;
  p.tell();
  await act(async () => undefined);
  expect(p.seeks).toEqual([12]);
});
