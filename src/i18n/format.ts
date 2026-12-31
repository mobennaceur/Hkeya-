import { addDays, dateOf, type Day, daysBetween, toMinutes } from '@/lib/days';

import type { LocaleCode } from './locales';
import { LOCALES } from './locales';

/**
 * Dates et durées écrites à la main : `Intl` ignore les noms de mois tunisiens et n'est pas complet sur tous les téléphones.
 */
export function duration(minutes: number, locale: LocaleCode): string {
  const total = Math.max(0, Math.round(minutes));
  return LOCALES[locale].messages.time.duration(Math.floor(total / 60), total % 60);
}

/** Heure du jour. Passé minuit, on retombe sur l'heure du lendemain. */
export function clock(at: number | string, locale: LocaleCode): string {
  const total = (((typeof at === 'string' ? toMinutes(at) : Math.round(at)) % 1440) + 1440) % 1440;
  return LOCALES[locale].messages.time.clock(Math.floor(total / 60), total % 60);
}

const withYear = (text: string, day: Day, now: Day) =>
  day.slice(0, 4) === now.slice(0, 4) ? text : `${text} ${day.slice(0, 4)}`;

/** « samedi 2 janvier », avec l'année si ce n'est pas celle en cours. */
export function longDate(day: Day, locale: LocaleCode, now: Day): string {
  const { time } = LOCALES[locale].messages;
  const date = dateOf(day);
  const text = time.full(time.weekdays[date.getDay()]!, time.date(date.getDate(), time.months[date.getMonth()]!));
  // Autour du 1er janvier, « samedi 2 janvier » se comprend sans l'année.
  return Math.abs(daysBetween(now, day)) < 60 ? text : withYear(text, day, now);
}

export function shortDate(day: Day, locale: LocaleCode, now: Day): string {
  const { time } = LOCALES[locale].messages;
  const date = dateOf(day);
  return withYear(time.date(date.getDate(), time.monthsShort[date.getMonth()]!), day, now);
}

/** « demain », « dans 3 jours », puis la date. */
export function nearDate(day: Day, locale: LocaleCode, now: Day): string {
  const { time } = LOCALES[locale].messages;
  const days = daysBetween(now, day);
  if (days === 0) return time.today;
  if (days === 1) return time.tomorrow;
  if (days === -1) return time.yesterday;
  if (days > 1 && days < 7) return time.inDays(days);
  if (days < 0 && days > -7) return time.daysAgo(-days);
  return shortDate(day, locale, now);
}

/** Les sept jours qui commencent un lundi, pour un mois entier : la grille d'un calendrier. */
export function monthGrid(year: number, month: number): Day[] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const lead = (dateOf(first).getDay() + 6) % 7;
  const start = addDays(first, -lead);
  const length = new Date(year, month, 0).getDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => addDays(start, i));
}
