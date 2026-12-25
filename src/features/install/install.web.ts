import { useSyncExternalStore } from 'react';

import { usePlayer } from '@/features/player/store';

import type { Install, Offline } from './install';

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
/** Posés par tools/web/installable.mjs. Absents d'une version web simplement exportée : rien ne se propose alors. */
const page = globalThis as { hkeyaInstallable?: boolean; hkeyaPrompt?: InstallPrompt | null };

/** Les mots exacts des menus de l'iPhone, dans la langue du téléphone et non dans celle de l'application. */
const MENUS: Record<string, { share: string; home: string; add: string }> = {
  fr: { share: 'Partager', home: 'Sur l’écran d’accueil', add: 'Ajouter' },
  ar: { share: 'مشاركة', home: 'إضافة إلى الصفحة الرئيسية', add: 'إضافة' },
  en: { share: 'Share', home: 'Add to Home Screen', add: 'Add' },
};

export const installed = () =>
  matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let cached: Install | null | undefined;
function read(): Install | null {
  if (!page.hkeyaInstallable || installed()) return null;
  if (isApple()) {
    const words = MENUS[navigator.language.slice(0, 2)] ?? MENUS.en!;
    // À partir de Safari 26, « Partager » est rangé derrière les trois points, à côté de l'adresse.
    const safari = Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0);
    return { kind: 'steps', behindDots: safari >= 26, ...words };
  }
  const offer = page.hkeyaPrompt;
  if (!offer) return null;
  return {
    kind: 'prompt',
    async ask() {
      const { outcome } = await offer.prompt();
      // Une proposition ne sert qu'une fois ; le navigateur en refait une plus tard s'il le juge utile.
      page.hkeyaPrompt = null;
      changed();
      return outcome === 'accepted';
    },
  };
}
const listeners = new Set<() => void>();
const changed = () => {
  cached = undefined;
  listeners.forEach((notify) => notify());
};
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  addEventListener('hkeya-prompt', changed);
  addEventListener('appinstalled', changed);
  return () => {
    listeners.delete(notify);
    if (listeners.size) return;
    removeEventListener('hkeya-prompt', changed);
    removeEventListener('appinstalled', changed);
  };
};
const current = () => (cached === undefined ? (cached = read()) : cached);

export const useInstall = (): Install | null => useSyncExternalStore(subscribe, current, () => null);

let offline: Offline | null = null;
const offlineReaders = new Set<() => void>();
const told = ({ data }: MessageEvent<{ voices?: Omit<Offline, 'proven'> } | null>) => {
  if (!data?.voices) return;
  // Après une première visite trop courte, un iPhone oublie parfois qu'il garde la page. On ne promet que ce qu'on a vu.
  offline = { ...data.voices, proven: !!navigator.serviceWorker.controller };
  offlineReaders.forEach((notify) => notify());
};
export const useOffline = (): Offline | null =>
  useSyncExternalStore(
    (notify) => {
      offlineReaders.add(notify);
      return () => offlineReaders.delete(notify);
    },
    () => offline,
    () => null,
  );

/** Écrans où recharger la page ne coûte rien à personne : ni saisie, ni prise de voix. */
const CALM = /^\/?(explore|wall|profile|notifications|following|story\/[^/]+|teller\/[^/]+)?\/?$/;

/**
 * Une nouvelle version s'installe à côté de celle qui tourne. On bascule quand la personne quitte l'application des yeux,
 * jamais pendant qu'elle écoute, écrit ou raconte.
 */
export function watchUpdates(): () => void {
  const worker = navigator.serviceWorker;
  if (!page.hkeyaInstallable || !worker) return () => undefined;
  const base = process.env.EXPO_BASE_URL ?? '';
  let waiting = false;
  // À redire à chaque ouverture : le navigateur coupe un long téléchargement quand on change d'application.
  const keepVoices = () => void worker.ready.then((registration) => registration.active?.postMessage('voices'));
  const arrived = () => {
    waiting = true;
  };
  const turned = () => {
    if (document.visibilityState === 'visible') {
      void worker.ready.then((registration) => registration.update()).catch(() => undefined);
      return;
    }
    const { status } = usePlayer.getState();
    if (waiting && status !== 'playing' && status !== 'loading' && CALM.test(location.pathname.slice(base.length)))
      location.reload();
  };
  // Sans version précédente, il n'y a rien à remplacer : la page vient du réseau, elle est à jour.
  if (worker.controller) worker.addEventListener('controllerchange', arrived);
  worker.addEventListener('controllerchange', keepVoices);
  worker.addEventListener('message', told);
  addEventListener('online', keepVoices);
  document.addEventListener('visibilitychange', turned);
  keepVoices();
  return () => {
    worker.removeEventListener('controllerchange', arrived);
    worker.removeEventListener('controllerchange', keepVoices);
    worker.removeEventListener('message', told);
    removeEventListener('online', keepVoices);
    document.removeEventListener('visibilitychange', turned);
  };
}

export function paintBrowser(background: string): void {
  document.body.style.backgroundColor = background;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

export function liftSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.style.opacity = '0';
  setTimeout(() => splash.remove(), 200);
}
