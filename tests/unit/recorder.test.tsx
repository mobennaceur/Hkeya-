import { act, renderHook } from '@testing-library/react-native';
import * as Audio from 'expo-audio';

import { levelOf, type Take, useVoiceRecorder } from '@/features/record/useVoiceRecorder';
import { recordings } from '@/services/recordings';

/** Micro factice : il avance d'une seconde à chaque seconde simulée, tant que personne ne le coupe. */
const mic = { isRecording: false, durationMillis: 0, metering: -20, uri: null as string | null, gone: false };
const mockRecorder = {
  get uri() {
    if (mic.gone) throw new Error('Unable to find the native shared object associated with given JavaScript object');
    return mic.uri;
  },
  getStatus: () => ({ ...mic }),
  prepareToRecordAsync: jest.fn(async () => {
    Object.assign(mic, { durationMillis: 0, uri: 'file:///cache/prise.m4a' });
  }),
  record: jest.fn(() => {
    mic.isRecording = true;
  }),
  pause: jest.fn(() => {
    mic.isRecording = false;
  }),
  stop: jest.fn(async () => {
    Object.assign(mic, { isRecording: false, durationMillis: 0 });
  }),
};
const permission = (over: object) => ({
  granted: false,
  canAskAgain: true,
  status: 'denied',
  expires: 'never',
  ...over,
});

jest.mock('expo-audio', () => ({
  AudioQuality: { HIGH: 96 },
  IOSOutputFormat: { MPEG4AAC: 'aac ' },
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlayer: jest.fn(),
  useAudioRecorder: () => mockRecorder,
  getRecordingPermissionsAsync: jest.fn(),
  requestRecordingPermissionsAsync: jest.fn(),
}));

const audio = jest.mocked(Audio);
const speak = (seconds: number) =>
  act(async () => {
    for (let i = 0; i < seconds * 10; i++) {
      if (mic.isRecording) mic.durationMillis += 100;
      await jest.advanceTimersByTimeAsync(100);
    }
  });

async function open() {
  const takes: Take[] = [];
  const onTake = (take: Take) => takes.push(take);
  const { result } = await renderHook(() => useVoiceRecorder(onTake));
  return { result, takes };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(mic, { isRecording: false, durationMillis: 0, uri: null, gone: false });
  audio.getRecordingPermissionsAsync.mockResolvedValue(permission({ granted: true }) as never);
});
afterEach(() => jest.useRealTimers());

describe('enregistreur', () => {
  it('enregistre, met en pause, reprend et rend une prise', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    expect(result.current.phase).toBe('recording');
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsRecording: true }));
    await speak(4);
    expect(result.current.elapsedMs).toBe(4000);
    expect(result.current.level).toBeGreaterThan(0.5);
    await act(async () => result.current.pause());
    expect(result.current).toMatchObject({ phase: 'paused', level: 0 });
    await speak(3);
    expect(result.current.elapsedMs).toBe(4000);
    await act(async () => result.current.resume());
    await speak(2);
    await act(() => result.current.finish());
    expect(takes).toEqual([{ id: expect.any(String), recording: `${takes[0]!.id}.m4a`, durationMs: 6000 }]);
    expect(result.current).toMatchObject({ phase: 'idle', problem: null });
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsRecording: false }));
  });

  it('demande le micro, et distingue le refus réparable du refus définitif', async () => {
    audio.getRecordingPermissionsAsync.mockResolvedValue(permission({}) as never);
    audio.requestRecordingPermissionsAsync.mockResolvedValueOnce(permission({ canAskAgain: true }) as never);
    const { result } = await open();
    await act(() => result.current.start());
    expect(result.current.phase).toBe('askable');
    audio.requestRecordingPermissionsAsync.mockResolvedValueOnce(permission({ canAskAgain: false }) as never);
    await act(() => result.current.start());
    expect(result.current.phase).toBe('denied');
    // Autorisé entre-temps dans les réglages du téléphone.
    audio.getRecordingPermissionsAsync.mockResolvedValue(permission({ granted: true }) as never);
    await act(() => result.current.start());
    expect(result.current.phase).toBe('recording');
  });

  it('refuse une prise trop courte sans rien garder', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(1);
    await act(() => result.current.finish());
    expect(result.current).toMatchObject({ phase: 'idle', problem: 'tooShort' });
    expect(takes).toEqual([]);
    expect(recordings.keep).not.toHaveBeenCalled();
  });

  it('un appel entrant met en pause sans perdre la prise', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(5);
    // Micro coupé par le système : son compteur retombe à zéro tant qu'il ne tourne pas.
    Object.assign(mic, { isRecording: false, durationMillis: 0 });
    await speak(1);
    expect(result.current).toMatchObject({ phase: 'paused', problem: 'interrupted', elapsedMs: 5000 });
    mic.durationMillis = 5000;
    await act(async () => result.current.resume());
    await speak(2);
    await act(() => result.current.finish());
    expect(takes[0]!.durationMs).toBe(7000);
  });

  it('s’arrête à dix minutes et garde tout', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    mic.durationMillis = 599_500;
    await speak(1);
    expect(takes).toHaveLength(1);
    expect(takes[0]!.durationMs).toBe(600_000);
    expect(result.current).toMatchObject({ phase: 'idle', problem: 'limitReached' });
  });

  it('dit que l’enregistrement a échoué plutôt que de perdre la prise en silence', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(4);
    jest.mocked(recordings.keep).mockRejectedValueOnce(new Error('disque plein'));
    await act(() => result.current.finish());
    expect(result.current).toMatchObject({ phase: 'idle', problem: 'failed' });
    expect(takes).toEqual([]);
  });

  it('un réglage audio refusé à la fin ne coûte pas la prise', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(4);
    audio.setAudioModeAsync.mockRejectedValueOnce(new Error('session audio occupée'));
    await act(() => result.current.finish());
    expect(result.current).toMatchObject({ phase: 'idle', problem: null });
    expect(takes).toMatchObject([{ durationMs: 4000 }]);
  });

  it('l’enregistreur disparu pendant que le micro s’arrête ne coûte pas la prise', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(4);
    // Écran démonté par le système : l'objet natif n'existe plus quand l'arrêt répond.
    mockRecorder.stop.mockImplementationOnce(async () => {
      mic.gone = true;
    });
    await act(() => result.current.finish());
    expect(takes).toMatchObject([{ durationMs: 4000 }]);
  });

  it('efface la prise si on le demande', async () => {
    const { result, takes } = await open();
    await act(() => result.current.start());
    await speak(4);
    await act(() => result.current.discard());
    expect(result.current).toMatchObject({ phase: 'idle', problem: null });
    expect(takes).toEqual([]);
  });

  it('traduit les décibels en hauteur d’arc', () => {
    expect([undefined, -160, -50, -29, -8, 0].map(levelOf)).toEqual([0, 0, 0, 0.5, 1, 1]);
  });
});
