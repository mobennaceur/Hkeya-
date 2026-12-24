import type { LocaleCode } from './locales';
import { LOCALES } from './locales';

/** 65 000 ms donne « 1:05 ». Même écriture dans les trois langues : la Tunisie compte avec les chiffres 0 à 9. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function spokenDuration(ms: number, locale: LocaleCode): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return LOCALES[locale].messages.time.spoken(Math.floor(total / 60), total % 60);
}

const DAY = 86_400_000;
const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** Date relative jusqu'à une semaine, puis date courte. */
export function ago(iso: string, locale: LocaleCode, now = Date.now()): string {
  const { time } = LOCALES[locale].messages;
  const at = new Date(iso).getTime();
  const elapsed = now - at;
  if (elapsed < 60_000) return time.now;
  if (elapsed < 3_600_000) return time.minutes(Math.floor(elapsed / 60_000));
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days === 0) return time.hours(Math.floor(elapsed / 3_600_000));
  if (days === 1) return time.yesterday;
  if (days < 7) return time.days(days);
  return shortDate(iso, locale, now);
}

/** Date courte écrite à la main : `Intl` ignore les noms de mois tunisiens et n'est pas complet sur tous les téléphones. */
export function shortDate(iso: string, locale: LocaleCode, now = Date.now()): string {
  const { time } = LOCALES[locale].messages;
  const d = new Date(iso);
  const year = d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return time.date(d.getDate(), time.months[d.getMonth()]!) + year;
}
