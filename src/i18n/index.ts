import { usePreferences } from '@/features/preferences/store';
import type { Day } from '@/lib/days';
import type { Kind, Place, RegionCode } from '@/lib/domain';

import { clock, duration, longDate, nearDate, shortDate } from './format';
import { type LocaleCode, LOCALES } from './locales';

export { monthGrid } from './format';
export { type Direction, LOCALE_CODES, type LocaleCode, LOCALES, scriptOf } from './locales';
export { CONTENT_TAGS, contentProps, directionProps, languageProps } from './markup';

function build(locale: LocaleCode) {
  const def = LOCALES[locale];
  const t = def.messages;
  return {
    t,
    locale,
    tag: def.tag,
    script: def.script,
    direction: def.direction,
    isRTL: def.direction === 'rtl',
    /** « Zaghouan, 1 h 05 de route, gratuit » : les morceaux vides disparaissent, la virgule suit l'écriture. */
    join: (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(def.comma),
    /** Textes d'un lieu dans la langue de l'interface. */
    of: (place: Place) => place[locale],
    duration: (minutes: number) => duration(minutes, locale),
    clock: (at: number | string) => clock(at, locale),
    longDate: (day: Day, now: Day) => longDate(day, locale, now),
    shortDate: (day: Day, now: Day) => shortDate(day, locale, now),
    nearDate: (day: Day, now: Day) => nearDate(day, locale, now),
    region: (code: RegionCode) => t.regions[code],
    kind: (code: Kind) => t.kinds[code],
  };
}

export type I18n = ReturnType<typeof build>;

const cache: Partial<Record<LocaleCode, I18n>> = {};

/** Accès aux textes hors d'un composant. */
export const i18nFor = (locale: LocaleCode): I18n => (cache[locale] ??= build(locale));

export const useI18n = (): I18n => i18nFor(usePreferences((s) => s.locale));
