import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { renderRouter } from 'expo-router/testing-library';

import { useToast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { useGuestProgress, useUnsent } from '@/features/library/progress';
import { player } from '@/features/player/store';
import { usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import type { LocaleCode } from '@/i18n';
import { backend } from '@/services';
import type { EngineStatus } from '@/services/audio/types';
import { queryClient } from '@/services/query';

/** Haut-parleur factice, commandé par les tests : `speaker.say({ positionMs: 4000 })`. */
export const speaker = {
  listener: (_: EngineStatus) => {},
  say(status: Partial<EngineStatus>) {
    speaker.listener({ playing: true, buffering: false, positionMs: 0, finished: false, error: null, ...status });
  },
};

export const mockAudioEngine = {
  setPlaybackMode: jest.fn(async () => undefined),
  setRecordingMode: jest.fn(async () => undefined),
  audioEngine: {
    prime: jest.fn(),
    load: jest.fn(async () => undefined),
    play: jest.fn(),
    pause: jest.fn(),
    seek: jest.fn(async () => undefined),
    setRate: jest.fn(),
    unload: jest.fn(),
    subscribe: (listener: (s: EngineStatus) => void) => {
      speaker.listener = listener;
      return () => undefined;
    },
  },
};

export const MEMBER = { name: 'Leila', email: 'leila@exemple.tn', password: 'couscous1' };

interface OpenOptions {
  locale?: LocaleCode;
  firstTime?: boolean;
  member?: boolean;
}

/** Ouvre la vraie application, avec ses vraies routes et le backend de démonstration, sur l'écran demandé. */
export async function openApp(
  initialUrl = '/',
  { locale = 'fr', firstTime = false, member = false }: OpenOptions = {},
) {
  player.close();
  await backend.demo!.reset();
  await AsyncStorage.clear();
  queryClient.clear();
  useDrafts.setState({ drafts: [] });
  useGuestProgress.setState({ entries: [] });
  useUnsent.setState({ userId: null, entries: [] });
  useToast.setState({ current: null });
  onlineManager.setOnline(true);
  useSession.setState({ status: 'loading', session: null });
  usePreferences.getState().reset();
  usePreferences.getState().set({ locale, onboarded: !firstTime });
  if (member) await backend.auth.signUp(MEMBER);
  // L'écriture du cache est différée. On la laisse finir avec l'horloge en place : `renderRouter` en pose une neuve,
  // et une minuterie perdue bloquerait toutes les écritures suivantes.
  if (Object.hasOwn(setTimeout, 'clock')) await jest.advanceTimersByTimeAsync(5000);
  await AsyncStorage.removeItem('hkeya.cache');
  return renderRouter('./src/app', { initialUrl });
}
