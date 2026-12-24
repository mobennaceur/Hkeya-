import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type TextScale } from '@/design-system/tokens';
import { type LocaleCode, pickLocale } from '@/i18n/locales';
import { type Lang, LANGS } from '@/lib/domain';

export type Appearance = 'light' | 'night' | 'system';

export const PLAYBACK_RATES = [0.8, 1, 1.2, 1.5] as const;

interface Preferences {
  locale: LocaleCode;
  onboarded: boolean;
  /** Quelqu'un s'est déjà connecté ici : on lui propose alors la connexion plutôt que la création de compte. */
  hadAccount: boolean;
  /** Claire par défaut : c'est le visage de la marque. « Comme le téléphone » reste à un geste. */
  appearance: Appearance;
  textScale: TextScale;
  listenLangs: readonly Lang[];
  playbackRate: number;
  autoNext: boolean;
  /** La proposition d'installer la version web a été écartée. Elle reste dans les paramètres. */
  installLater: boolean;
  /** Derniers choix du formulaire de publication, proposés la fois suivante. */
  lastPublish: { lang?: Lang; region?: string | null };
}

interface PreferencesActions {
  set: (patch: Partial<Preferences>) => void;
  toggleListenLang: (lang: Lang) => void;
  reset: () => void;
}

const defaults = (): Preferences => ({
  locale: pickLocale(getLocales().map((l) => l.languageCode)),
  onboarded: false,
  hadAccount: false,
  appearance: 'light',
  textScale: 'normal',
  listenLangs: LANGS,
  playbackRate: 1,
  autoNext: false,
  installLater: false,
  lastPublish: {},
});

export const PREFERENCES_KEY = 'hkeya.preferences';

/** Réglages de l'appareil. Rien de personnel ici : ni jeton, ni adresse. */
export const usePreferences = create<Preferences & PreferencesActions>()(
  persist(
    (set) => ({
      ...defaults(),
      set: (patch) => set(patch),
      toggleListenLang: (lang) =>
        set(({ listenLangs }) => {
          const next = listenLangs.includes(lang) ? listenLangs.filter((l) => l !== lang) : [...listenLangs, lang];
          // Au moins une langue reste choisie, sinon l'accueil serait vide.
          return next.length ? { listenLangs: next } : {};
        }),
      reset: () => set({ ...defaults(), onboarded: false }),
    }),
    { name: PREFERENCES_KEY, version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
