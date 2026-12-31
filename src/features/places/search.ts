import { LOCALES } from '@/i18n/locales';
import type { Kind, Place, Point, RegionCode } from '@/lib/domain';
import { matches } from '@/lib/search';

import { PLACES } from './catalogue';
import { road } from './travel';

export interface PlaceFilters {
  readonly q: string;
  readonly kinds: readonly Kind[];
  readonly region: RegionCode | null;
  /** Route au plus, en minutes. */
  readonly within: number | null;
  readonly free: boolean;
  readonly kids: boolean;
  /** Seulement ce qui est agréable en ce moment. */
  readonly season: boolean;
  readonly easy: boolean;
}

export const NO_FILTER: PlaceFilters = {
  q: '', kinds: [], region: null, within: null, free: false, kids: false, season: false, easy: false,
}; // prettier-ignore

/** Nombre de réglages actifs, la recherche écrite mise à part : elle se voit déjà dans son champ. */
export const countFilters = (f: PlaceFilters): number =>
  f.kinds.length + [f.region, f.within, f.free, f.kids, f.season, f.easy].filter(Boolean).length;

/** Un lieu se trouve par son nom, sa ville, son envie ou ce qu'on y fait, dans les trois langues à la fois. */
const words = new Map<string, string>();
function wordsOf(place: Place): string {
  let known = words.get(place.id);
  if (!known) {
    known = [
      place.id, place.sign,
      ...[place.fr, place.ar, place.tn].flatMap((t) => [t.name, t.hook, t.about, ...t.todo]),
      ...Object.values(LOCALES).flatMap(({ messages }) => [
        messages.regions[place.region],
        ...place.kinds.map((kind) => messages.kinds[kind]),
      ]),
    ].join(' '); // prettier-ignore
    words.set(place.id, known);
  }
  return known;
}

/** Le nom d'abord : « Tunis » doit donner la médina avant un village qui cite la capitale. */
const inName = (place: Place, q: string) =>
  matches([place.sign, place.fr.name, place.ar.name, place.tn.name].join(' '), q);

export function searchPlaces(filters: PlaceFilters, from: Point, month: number): Place[] {
  const found = PLACES.filter(
    (place) =>
      (!filters.kinds.length || filters.kinds.some((kind) => place.kinds.includes(kind))) &&
      (!filters.region || place.region === filters.region) &&
      (!filters.free || place.paid === false) &&
      (!filters.kids || place.kids) &&
      (!filters.easy || place.effort === 1) &&
      (!filters.season || place.months.includes(month)) &&
      (!filters.q.trim() || matches(wordsOf(place), filters.q)) &&
      (filters.within === null || road(from, place).minutes <= filters.within),
  );
  const minutes = new Map(found.map((place) => [place.id, road(from, place).minutes]));
  const q = filters.q.trim();
  return found.sort(
    (a, b) =>
      (q ? Number(inName(b, q)) - Number(inName(a, q)) : 0) ||
      minutes.get(a.id)! - minutes.get(b.id)! ||
      a.id.localeCompare(b.id),
  );
}
