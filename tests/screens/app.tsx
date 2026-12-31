import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { renderRouter, screen } from 'expo-router/testing-library';

import { useToast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { useBrowse } from '@/features/map/store';
import { stopAt } from '@/features/outings/plan';
import { placeById } from '@/features/places/catalogue';
import { NO_FILTER } from '@/features/places/search';
import { usePreferences } from '@/features/preferences/store';
import type { LocaleCode } from '@/i18n';
import { addDays, today } from '@/lib/days';
import type { Outing } from '@/lib/domain';
import { backend } from '@/services';
import { queryClient } from '@/services/query';

export const MEMBER = { name: 'Leila', email: 'leila@exemple.tn', password: 'couscous1' };

/** Une sortie déjà prévue : demain à Zaghouan, départ à 9 h de Tunis. */
export const outing = (over: Partial<Outing> = {}): Outing => ({
  id: '11111111-1111-4111-8111-111111111111',
  title: '',
  day: addDays(today(), 1),
  startsAt: '09:00',
  from: 'tunis',
  stops: [stopAt(placeById('zaghouan')!), stopAt(placeById('takrouna')!)],
  people: [],
  pack: [],
  note: '',
  updatedAt: new Date().toISOString(),
  ...over,
});

interface OpenOptions {
  locale?: LocaleCode;
  firstTime?: boolean;
  member?: boolean;
  /** Ce que la personne a déjà créé avant d'ouvrir. */
  before?: () => Promise<unknown>;
}

/** Ouvre la vraie application, avec ses vraies routes et le backend de démonstration, sur l'écran demandé. */
export async function openApp(
  initialUrl = '/',
  { locale = 'fr', firstTime = false, member = false, before }: OpenOptions = {},
) {
  await backend.wipe();
  await AsyncStorage.clear();
  queryClient.clear();
  useToast.setState({ current: null });
  useBrowse.setState({ filters: NO_FILTER, view: 'map', picked: null, typing: false });
  onlineManager.setOnline(true);
  useSession.setState({ status: 'loading', session: null });
  usePreferences.getState().reset();
  usePreferences.getState().set({ locale, onboarded: !firstTime });
  if (member) await backend.auth.signUp(MEMBER);
  await before?.();
  // L'écriture du cache est différée. On la laisse finir avec l'horloge en place : `renderRouter` en pose une neuve,
  // et une minuterie perdue bloquerait toutes les écritures suivantes.
  if (Object.hasOwn(setTimeout, 'clock')) await jest.advanceTimersByTimeAsync(5000);
  await AsyncStorage.removeItem('hkeya.cache.v2');
  return renderRouter('./src/app', { initialUrl });
}

/** L'application se ferme puis se rouvre : la mémoire repart de zéro, l'appareil a tout gardé. */
export async function reopenApp(initialUrl: string, whileClosed?: () => Promise<unknown>) {
  screen.unmount();
  queryClient.clear();
  useSession.setState({ status: 'loading', session: null });
  await whileClosed?.();
  return renderRouter('./src/app', { initialUrl });
}
