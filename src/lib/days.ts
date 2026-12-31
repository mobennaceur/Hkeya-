/** Jours écrits AAAA-MM-JJ, dans le fuseau du téléphone. Une sortie prévue samedi reste samedi, où que l'on soit. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

export const dayOf = (date: Date): Day => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const today = (): Day => dayOf(new Date());
/** Midi, pour ne jamais tomber sur un changement d'heure. */
export const dateOf = (day: Day): Date => new Date(`${day}T12:00:00`);

export function addDays(day: Day, count: number): Day {
  const date = dateOf(day);
  date.setDate(date.getDate() + count);
  return dayOf(date);
}

export const daysBetween = (from: Day, to: Day): number =>
  Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000);

export const monthOf = (day: Day): number => Number(day.slice(5, 7));
export const isDay = (text: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(text) && dayOf(dateOf(text)) === text;

/** Prochain samedi, ou aujourd'hui si c'en est un : une sortie se fait plus souvent le week-end. */
export function nextSaturday(day: Day): Day {
  return addDays(day, (6 - dateOf(day).getDay() + 7) % 7);
}

/** « 09:30 » vers des minutes depuis minuit, et retour. Au-delà de minuit, l'heure continue le lendemain. */
export const toMinutes = (clock: string): number => {
  const [h, m] = clock.split(':').map(Number) as [number, number];
  return h * 60 + m;
};
export const toClock = (minutes: number): string => {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
