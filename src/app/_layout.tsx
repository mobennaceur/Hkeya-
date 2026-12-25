import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { type ErrorBoundaryProps, LocaleProvider, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button, EmptyState, Screen, ToastHost } from '@/design-system/components';
import { BlankDoor } from '@/design-system/door/Door';
import { useReducedMotion } from '@/design-system/motion';
import { ThemeProvider, useColors } from '@/design-system/theme';
import { playerColors } from '@/design-system/tokens';
import { watchSession } from '@/features/auth/session';
import { player } from '@/features/player/store';
import { BrowserInsets } from '@/features/install/components/BrowserInsets';
import { liftSplash, paintBrowser, watchUpdates } from '@/features/install/install';
import { usePreferences } from '@/features/preferences/store';
import { useScheme } from '@/features/preferences/useScheme';
import { explainRefusals } from '@/features/refusals';
import { directionProps, useI18n } from '@/i18n';
import { audioEngine } from '@/services/audio/engine';
import { connectQueryToDevice, isPersistable, persister, queryClient } from '@/services/query';

void SplashScreen.preventAutoHideAsync();

const FONTS = {
  'HkeyaKufi-SemiBold': require('@/assets/fonts/HkeyaKufi-SemiBold.ttf'),
  'ReadexPro-Regular': require('@/assets/fonts/ReadexPro-Regular.ttf'),
  'ReadexPro-Medium': require('@/assets/fonts/ReadexPro-Medium.ttf'),
  'ReadexPro-SemiBold': require('@/assets/fonts/ReadexPro-SemiBold.ttf'),
};

const PERSIST = {
  persister,
  maxAge: 7 * 86_400_000,
  buster: '1',
  dehydrateOptions: {
    shouldDehydrateQuery: (query: { state: { status: string }; queryKey: readonly unknown[] }) =>
      query.state.status === 'success' && isPersistable(query.queryKey),
  },
};

/** Réglages relus et polices prêtes. Un stockage défaillant ne doit pas bloquer l'ouverture : on part alors des réglages par défaut. */
function useReady(): boolean {
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const hydrated = useSyncExternalStore(
    (notify) => usePreferences.persist.onFinishHydration(notify),
    () => usePreferences.persist.hasHydrated(),
    () => false,
  );
  const [waitedEnough, setWaitedEnough] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaitedEnough(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  return (fontsLoaded || fontError !== null) && (hydrated || waitedEnough);
}

export default function RootLayout() {
  const ready = useReady();
  const colors = useScheme();
  const { direction, tag } = useI18n();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hide();
    liftSplash();
  }, [ready]);

  useEffect(() => {
    const stops = [connectQueryToDevice(), player.connect(audioEngine), explainRefusals(), watchUpdates()];
    return () => stops.forEach((stop) => stop());
  }, []);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
    if (Platform.OS === 'web') {
      document.documentElement.lang = tag;
      document.documentElement.dir = direction;
    }
  }, [colors, direction, tag]);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={PERSIST}>
        <SessionWatcher />
        <ThemeProvider colors={colors}>
          <BrowserBar />
          <BrowserInsets>
            <LocaleProvider direction={direction}>
              <View {...directionProps(direction)} style={{ flex: 1, direction, backgroundColor: colors.background }}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    // Réglée écran par écran : sur iOS, un écran présenté par-dessus décide seul de sa barre d'état.
                    statusBarStyle: colors.scheme === 'night' ? 'light' : 'dark',
                    contentStyle: { backgroundColor: colors.background, direction },
                    animation: reduced ? 'fade' : 'default',
                  }}
                >
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
                  <Stack.Screen
                    name="player"
                    options={{
                      presentation: 'fullScreenModal',
                      animation: reduced ? 'fade' : 'slide_from_bottom',
                      statusBarStyle: 'light',
                    }}
                  />
                  {/* Une page ordinaire qui monte du bas. En fenêtre modale, iOS refuserait de l'ouvrir pendant qu'une feuille se referme. */}
                  <Stack.Screen name="record" options={{ animation: reduced ? 'fade' : 'slide_from_bottom' }} />
                </Stack>
                <ToastHost />
              </View>
            </LocaleProvider>
          </BrowserInsets>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

/** Dans un navigateur, la bande derrière l'heure prend la couleur de l'écran : bleue dans le lecteur, claire ou sombre ailleurs. */
function BrowserBar() {
  const colors = useColors();
  const inPlayer = usePathname() === '/player';
  useEffect(() => paintBrowser((inPlayer ? playerColors : colors).background), [colors, inPlayer]);
  return null;
}

/** Attend que le cache du disque soit relu : une session finie doit pouvoir l'effacer, pas se faire doubler par lui. */
function SessionWatcher() {
  const restoring = useIsRestoring();
  useEffect(() => (restoring ? undefined : watchSession()), [restoring]);
  return null;
}

/** Dernier filet : une erreur d'affichage ne laisse jamais un écran blanc. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t, direction } = useI18n();
  useEffect(() => {
    SplashScreen.hide();
    console.error(error);
  }, [error]);
  return (
    <View {...directionProps(direction)} style={{ flex: 1, direction }}>
      <Screen>
        <EmptyState title={t.errors.crashTitle} text={t.errors.crashText} picture={<BlankDoor size={120} />}>
          <Button title={t.errors.goHome} onPress={() => void retry()} />
        </EmptyState>
      </Screen>
    </View>
  );
}
