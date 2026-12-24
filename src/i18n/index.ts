import { usePreferences } from '@/features/preferences/store';
import type { RegionCode, ThemeCode } from '@/lib/domain';

import { clock, shortDate, spokenDuration } from './format';
import { type LocaleCode, LOCALES } from './locales';

export { type Direction, LOCALE_CODES, type LocaleCode, LOCALES, scriptOf } from './locales';
export { CONTENT_TAGS, contentProps, directionProps, languageProps } from './markup';
export { useAgo } from './useAgo';

function build(locale: LocaleCode) {
  const def = LOCALES[locale];
  const t = def.messages;
  return {
    t,
    locale,
    tag: def.tag,
    storyLang: def.story,
    /** « Sbah el khir » s'arrête à midi. */
    greeting: (hour: number) => (hour >= 4 && hour < 12 ? t.home.morning : t.home.evening),
    script: def.script,
    direction: def.direction,
    isRTL: def.direction === 'rtl',
    /** « Titre, par Selma, 1 minute » : les morceaux vides disparaissent, la virgule suit l'écriture. */
    join: (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(def.comma),
    clock,
    spoken: (ms: number) => spokenDuration(ms, locale),
    date: (iso: string) => shortDate(iso, locale),
    region: (code: RegionCode | null) => (code ? t.regions[code] : ''),
    theme: (code: ThemeCode) => t.themes[code],
  };
}

export type I18n = ReturnType<typeof build>;

const cache: Partial<Record<LocaleCode, I18n>> = {};

/** Accès aux textes hors d'un composant (notifications système, écran verrouillé). */
export const i18nFor = (locale: LocaleCode): I18n => (cache[locale] ??= build(locale));

export const useI18n = (): I18n => i18nFor(usePreferences((s) => s.locale));
