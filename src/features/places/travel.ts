import { type Place, type Point, type RegionCode, REGIONS } from '@/lib/domain';

import { ACCESS, COLUMNS, NEAR, TOWNS } from './roads';

const RAD = Math.PI / 180;

/** Distance à vol d'oiseau, en kilomètres. */
export function straight(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

export interface Leg {
  readonly km: number;
  readonly minutes: number;
}
const FAR: Leg = { km: Infinity, minutes: Infinity };
const NONE: Leg = { km: 0, minutes: 0 };
const add = (a: Leg, b: Leg): Leg => ({ km: a.km + b.km, minutes: a.minutes + b.minutes });
/** À temps égal, la route la plus courte : le résultat ne dépend pas de l'ordre où l'on compare. */
const shorter = (a: Leg, b: Leg): Leg => ((b.minutes - a.minutes || b.km - a.km) < 0 ? b : a);

/** Temps connus : de chaque chef-lieu vers chaque lieu. */
const known = new Map<RegionCode, Map<string, Leg>>(
  REGIONS.map((code) => {
    const [minutes, km] = ACCESS[code].map((row) => row.split(' ').map(Number)) as [number[], number[]];
    return [code, new Map(COLUMNS.map((id, i) => [id as string, { km: km[i]!, minutes: minutes[i]! }]))];
  }),
);
const townAt = new Map(REGIONS.map((code) => [`${TOWNS[code].lat},${TOWNS[code].lng}`, code]));
const townOf = (point: Point) => townAt.get(`${point.lat},${point.lng}`);
const idOf = (point: Point) => ('id' in point ? (point as Place).id : null);

/** Hors du tableau, depuis la position du téléphone : une petite route tourne, on compte un tiers de plus que la ligne droite. */
const lane = (a: Point, b: Point): Leg => {
  const km = straight(a, b) * 1.33;
  return { km, minutes: (km / 48) * 60 };
};
/** En dessous, on y va sans passer par un chef-lieu. */
const NEAR_KM = 40;
/** Sortir de la ville, se garer : trois minutes de plus que la route seule. */
const DOOR = 3;

const closest = (point: Point, count: number) =>
  [...REGIONS].sort((a, b) => straight(point, TOWNS[a]) - straight(point, TOWNS[b])).slice(0, count);

/** De ce point à chaque chef-lieu voisin. Un lieu du catalogue a ses vrais temps, un point quelconque une estimation. */
const toTown = (point: Point, code: RegionCode): Leg =>
  known.get(code)!.get(idOf(point) ?? '') ?? lane(point, TOWNS[code]);

function measure(a: Point, b: Point): Leg {
  const [from, to] = [townOf(a), townOf(b)];
  if (from && to) return shorter(toTown(b, from), toTown(a, to));
  if (from) return toTown(b, from);
  if (to) return toTown(a, to);
  const pair = NEAR[`${idOf(a)} ${idOf(b)}`] ?? NEAR[`${idOf(b)} ${idOf(a)}`];
  if (pair !== undefined) return { km: straight(a, b) * 1.3, minutes: pair };
  const direct = straight(a, b) < NEAR_KM && !(idOf(a) && idOf(b)) ? lane(a, b) : FAR;
  // Par les villes proches de l'un ou de l'autre : l'aller et le retour prennent alors la même route.
  const towns = [...closest(a, 3), ...closest(b, 3)];
  return towns.reduce((best, code) => shorter(best, add(toTown(a, code), toTown(b, code))), direct);
}

const legs = new Map<string, Leg>();
const round = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

/** Route entre deux points, arrondie : c'est une estimation, et elle se présente comme telle. */
export function road(a: Point, b: Point): Leg {
  const key = `${a.lat},${a.lng} ${b.lat},${b.lng}`;
  const done = legs.get(key);
  if (done) return done;
  const leg = straight(a, b) < 0.8 ? NONE : measure(a, b);
  const result =
    leg === NONE ? NONE : { km: round(leg.km, leg.km < 30 ? 1 : 5), minutes: round(leg.minutes + DOOR, 5) };
  if (legs.size > 5000) legs.clear();
  legs.set(key, result);
  return result;
}
