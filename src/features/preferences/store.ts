import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type TextScale } from '@/design-system/tokens';
import { type LocaleCode, pickLocale } from '@/i18n/locales';
import type { Kind, Point, RegionCode } from '@/lib/domain';

export type Appearance = 'light' | 'night' | 'system';

interface Preferences {
  locale: LocaleCode;
  onboarded: boolean;
  /** Quelqu'un s'est déjà connecté ici : on lui propose alors la connexion plutôt que la création de compte. */
  hadAccount: boolean;
  /** Claire par défaut : c'est le visage de la marque. « Comme le téléphone » reste à un geste. */
  appearance: Appearance;
  textScale: TextScale;
  /** D'où l'on part : un gouvernorat, ou la position du téléphone si la personne l'a donnée. */
  from: RegionCode;
  here: Point | null;
  tastes: readonly Kind[];
  /** Avis dans l'application : la veille d'une sortie, et le lendemain pour en garder trace. */
  remindBefore: boolean;
  remindAfter: boolean;
  /** Avis déjà lus. Ils se calculent à partir des sorties, seul leur identifiant est gardé. */
  seen: readonly string[];
  /** La proposition d'installer la version web a été écartée. Elle reste dans les réglages. */
  installLater: boolean;
}

interface PreferencesActions {
  set: (patch: Partial<Preferences>) => void;
  toggleTaste: (kind: Kind) => void;
  markSeen: (ids: readonly string[]) => void;
  reset: () => void;
}

const defaults = (): Preferences => ({
  locale: pickLocale(getLocales().map((l) => l.languageCode)),
  onboarded: false,
  hadAccount: false,
  appearance: 'light',
  textScale: 'normal',
  from: 'tunis',
  here: null,
  tastes: [],
  remindBefore: true,
  remindAfter: true,
  seen: [],
  installLater: false,
});

export const PREFERENCES_KEY = 'hkeya.preferences';
const SEEN_MAX = 200;

/** Réglages de l'appareil. Rien de sensible ici : ni jeton, ni adresse e-mail. */
export const usePreferences = create<Preferences & PreferencesActions>()(
  persist(
    (set) => ({
      ...defaults(),
      set: (patch) => set(patch),
      toggleTaste: (kind) =>
        set(({ tastes }) => ({
          tastes: tastes.includes(kind) ? tastes.filter((k) => k !== kind) : [...tastes, kind],
        })),
      markSeen: (ids) =>
        set(({ seen }) => {
          const added = ids.filter((id) => !seen.includes(id));
          return added.length ? { seen: [...added, ...seen].slice(0, SEEN_MAX) } : {};
        }),
      reset: () => set(defaults()),
    }),
    {
      name: PREFERENCES_KEY,
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // La première version portait d'autres réglages. On en garde la langue, l'apparence et la taille du texte.
      migrate: (saved) => {
        const { locale, appearance, textScale } = (saved ?? {}) as Partial<Preferences>;
        const base = defaults();
        return {
          ...base,
          locale: locale ?? base.locale,
          appearance: appearance ?? base.appearance,
          textScale: textScale ?? base.textScale,
        } as Preferences & PreferencesActions;
      },
    },
  ),
);
