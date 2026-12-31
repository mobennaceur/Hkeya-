import { PLACES } from '@/content/places';
import type { Kind, Place, RegionCode } from '@/lib/domain';

export { PLACES };

const BY_ID = new Map(PLACES.map((place) => [place.id, place]));

/** Lieu par identifiant. `undefined` pour un lien ancien ou mal recopié. */
export const placeById = (id: string | null | undefined): Place | undefined => (id ? BY_ID.get(id) : undefined);
export const placesOf = (ids: readonly string[]): Place[] => ids.flatMap((id) => BY_ID.get(id) ?? []);
export const placesIn = (region: RegionCode): Place[] => PLACES.filter((place) => place.region === region);
export const placesFor = (kind: Kind): Place[] => PLACES.filter((place) => place.kinds.includes(kind));
