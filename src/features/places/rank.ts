import type { Kind, Place, Point } from '@/lib/domain';

import { PLACES } from './catalogue';
import { road } from './travel';

export interface Taste {
  readonly from: Point;
  readonly month: number;
  readonly tastes: readonly Kind[];
  readonly visited: ReadonlySet<string>;
}

/**
 * Ce qui fait remonter une idée : elle plaît, c'est la saison, ce n'est pas trop loin, et on n'y est pas déjà allé.
 * Des points simples, faciles à relire : chacun peut comprendre pourquoi un lieu est proposé.
 */
export function score(place: Place, { from, month, tastes, visited }: Taste): number {
  const { minutes } = road(from, place);
  const liked = place.kinds.filter((kind) => tastes.includes(kind)).length;
  return (
    (tastes.length ? liked * 20 + (tastes.includes(place.kinds[0]!) ? 10 : 0) : 15) +
    (place.months.includes(month) ? 30 : 0) +
    Math.max(0, 40 - minutes / 6) -
    (minutes < 25 ? 8 : 0) -
    (visited.has(place.id) ? 60 : 0)
  );
}

export const ranked = (taste: Taste): Place[] =>
  [...PLACES].sort((a, b) => score(b, taste) - score(a, taste) || a.id.localeCompare(b.id));

/** L'idée du jour : la même toute la journée, une autre demain, choisie parmi les mieux placées. */
export function ideaOf(day: string, taste: Taste, among = 7): Place {
  const best = ranked(taste).slice(0, among);
  const n = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  return best[((n % best.length) + best.length) % best.length]!;
}

/** Lieux voisins, pour compléter une journée. */
export const around = (place: Place, maxMinutes = 75): { place: Place; minutes: number }[] =>
  PLACES.filter((other) => other.id !== place.id)
    .map((other) => ({ place: other, minutes: road(place, other).minutes }))
    .filter(({ minutes }) => minutes <= maxMinutes)
    .sort((a, b) => a.minutes - b.minutes);
