import { placeById } from '@/features/places/catalogue';
import { around, ranked, type Taste } from '@/features/places/rank';
import { TOWNS } from '@/features/places/roads';
import { sun } from '@/features/places/sun';
import { road } from '@/features/places/travel';
import { type Day, toMinutes } from '@/lib/days';
import type { Outing, Place, Point, Stop } from '@/lib/domain';
import { newId } from '@/lib/id';

export interface PlannedStop {
  readonly stop: Stop;
  readonly place: Place | undefined;
  /** Route depuis l'étape précédente. Nulle pour une pause, prise sur place. */
  readonly drive: number;
  readonly km: number;
  /** Minutes depuis minuit, le jour de la sortie. */
  readonly arrives: number;
  readonly leaves: number;
}

export interface Plan {
  readonly leaves: number;
  readonly stops: readonly PlannedStop[];
  readonly backDrive: number;
  readonly backKm: number;
  readonly returns: number;
  readonly km: number;
  readonly driving: number;
  /** Coucher du soleil au dernier lieu, en minutes depuis minuit. */
  readonly sunset: number | null;
  /** La journée finit tard, ou se passe surtout en voiture : mieux vaut dormir sur place. */
  readonly long: boolean;
}

const LATE = 22 * 60;
const TOO_MUCH_DRIVING = 7 * 60;

/** Déroulé d'une journée : route, arrivée, départ, étape après étape, jusqu'au retour. */
export function planOf(outing: Pick<Outing, 'day' | 'startsAt' | 'from' | 'stops'>): Plan {
  const home: Point = TOWNS[outing.from];
  const leaves = toMinutes(outing.startsAt);
  let clock = leaves;
  let here: Point = home;
  let last: Place | undefined;
  let km = 0;
  let driving = 0;
  const stops = outing.stops.map((stop): PlannedStop => {
    const place = placeById(stop.placeId);
    const leg = place ? road(here, place) : { km: 0, minutes: 0 };
    const arrives = clock + leg.minutes;
    clock = arrives + stop.minutes;
    km += leg.km;
    driving += leg.minutes;
    if (place) {
      here = place;
      last = place;
    }
    return { stop, place, drive: leg.minutes, km: leg.km, arrives, leaves: clock };
  });
  const back = last ? road(here, home) : { km: 0, minutes: 0 };
  const returns = clock + back.minutes;
  const dusk = last ? sun(outing.day, last).set : null;
  return {
    leaves,
    stops,
    backDrive: back.minutes,
    backKm: back.km,
    returns,
    km: km + back.km,
    driving: driving + back.minutes,
    sunset: dusk ? dusk.getHours() * 60 + dusk.getMinutes() : null,
    long: returns > LATE || driving + back.minutes > TOO_MUCH_DRIVING,
  };
}

export const stopAt = (place: Place): Stop => ({
  id: newId(),
  placeId: place.id,
  label: '',
  minutes: Math.round(place.hours * 60),
});
export const breakFor = (label: string, minutes: number): Stop => ({ id: newId(), placeId: null, label, minutes });

/** Heure de départ qui fait arriver au bon moment : le matin tôt, ou deux heures avant le coucher du soleil. */
export function goodStart(place: Place, from: Point, day: Day): string {
  const { minutes } = road(from, place);
  if (minutes > 150) return '07:00';
  if (place.moment === 'evening') {
    const dusk = sun(day, place).set;
    const arrive = dusk.getHours() * 60 + dusk.getMinutes() - Math.round(place.hours * 60) + 15;
    const start = Math.max(9 * 60, Math.min(15 * 60, arrive - minutes));
    const rounded = Math.floor(start / 30) * 30;
    return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
  }
  return place.moment === 'midday' ? '10:00' : '09:00';
}

/**
 * Journée proposée autour d'un lieu, ou du lieu le mieux placé si la personne n'en choisit pas.
 * On ajoute le déjeuner et un second lieu proche, seulement si la journée le permet.
 */
export function dayFor(
  taste: Taste,
  fromRegion: Outing['from'],
  day: Day,
  lunch: string,
  first?: Place,
): Pick<Outing, 'day' | 'startsAt' | 'from' | 'stops'> {
  const place = first ?? ranked(taste).find((p) => road(taste.from, p).minutes <= 150) ?? ranked(taste)[0]!;
  const startsAt = road(taste.from, place).minutes > 120 ? '08:00' : '09:00';
  let draft = { day, startsAt, from: fromRegion, stops: [stopAt(place)] as Stop[] };
  const withLunch = { ...draft, stops: [...draft.stops, breakFor(lunch, 60)] };
  if (planOf(withLunch).returns >= 13 * 60) draft = withLunch;
  const second = around(place, 60).find(
    ({ place: other }) => other.kinds[0] !== place.kinds[0] && !taste.visited.has(other.id),
  );
  if (second) {
    const longer = { ...withLunch, stops: [...withLunch.stops, stopAt(second.place)] };
    const plan = planOf(longer);
    if (plan.returns <= 19 * 60 + 30 && !plan.long) draft = longer;
  }
  return draft;
}

/** Ordre des lieux qui fait le moins de route, départ et retour compris. Les pauses restent derrière le lieu qu'elles suivaient. */
export function shortest(outing: Pick<Outing, 'from' | 'stops'>): readonly Stop[] {
  const groups: Stop[][] = [];
  for (const stop of outing.stops) {
    if (stop.placeId || !groups.length) groups.push([stop]);
    else groups[groups.length - 1]!.push(stop);
  }
  const movable = groups.filter((g) => g[0]!.placeId);
  if (movable.length < 2 || movable.length > 7) return outing.stops;
  const home = TOWNS[outing.from];
  const at = (g: Stop[]) => placeById(g[0]!.placeId) ?? home;
  let best = groups;
  let shortestKm = Infinity;
  const visit = (order: Stop[][], left: Stop[][], here: Point, km: number) => {
    if (km >= shortestKm) return;
    if (!left.length) {
      const total = km + road(here, home).km;
      if (total < shortestKm) {
        shortestKm = total;
        best = order;
      }
      return;
    }
    left.forEach((g, i) => visit([...order, g], left.toSpliced(i, 1), at(g), km + road(here, at(g)).km));
  };
  const head = groups[0]!.some((s) => s.placeId) ? [] : [groups[0]!];
  visit([...head], movable, home, 0);
  return best.flat();
}
