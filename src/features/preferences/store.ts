import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { TEXT_SCALES, type TextScale } from '@/design-system/tokens';
import { LOCALE_CODES, type LocaleCode, pickLocale } from '@/i18n/locales';
import { type Kind, KINDS, type Point, type RegionCode, REGIONS } from '@/lib/domain';

const APPEARANCES = ['light', 'night', 'system'] as const;
export type Appearance = (typeof APPEARANCES)[number];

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

type Check = (value: unknown) => boolean;
const flag: Check = (value) => typeof value === 'boolean';
const among =
  (known: readonly string[]): Check =>
  (value) =>
    known.includes(value as string);
const listOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);
const point: Check = (value) =>
  [(value as Point | undefined)?.lat, (value as Point | undefined)?.lng].every((part) => Number.isFinite(part));

const CHECKS: Record<keyof Preferences, Check> = {
  locale: among(LOCALE_CODES),
  onboarded: flag,
  hadAccount: flag,
  appearance: among(APPEARANCES),
  textScale: among(Object.keys(TEXT_SCALES)),
  from: among(REGIONS),
  here: (value) => value === null || point(value),
  tastes: listOf(among(KINDS)),
  remindBefore: flag,
  remindAfter: flag,
  seen: listOf((id) => typeof id === 'string'),
  installLater: flag,
};

/**
 * Les réglages lisibles d'une copie enregistrée. Une valeur abîmée, ou qu'une autre version écrivait autrement, est laissée de
 * côté : gardée, elle fermerait les écrans à chaque ouverture.
 */
const readable = (saved: unknown): Partial<Preferences> =>
  Object.fromEntries(Object.entries(saved ?? {}).filter(([key, value]) => CHECKS[key as keyof Preferences]?.(value)));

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
        return { locale, appearance, textScale };
      },
      merge: (saved, current) => ({ ...current, ...readable(saved) }),
    },
  ),
);
