/** Vocabulaire métier partagé par toute l'application. Une valeur ajoutée ici doit l'être aussi dans supabase/migrations. */

/** Les 24 gouvernorats, du nord au sud. */
export const REGIONS = [
  'tunis', 'ariana', 'benarous', 'manouba', 'bizerte', 'nabeul', 'zaghouan', 'beja', 'jendouba', 'kef', 'siliana', 'sousse',
  'monastir', 'mahdia', 'kairouan', 'kasserine', 'sidibouzid', 'sfax', 'gafsa', 'tozeur', 'kebili', 'gabes', 'medenine',
  'tataouine',
] as const; // prettier-ignore
export type RegionCode = (typeof REGIONS)[number];

/** Ce qui fait sortir. */
export const KINDS = ['sea', 'village', 'heritage', 'nature', 'desert', 'craft'] as const;
export type Kind = (typeof KINDS)[number];

export const MOMENTS = ['morning', 'midday', 'evening'] as const;
export type Moment = (typeof MOMENTS)[number];

export const LIMITS = {
  nameMin: 2,
  nameMax: 40,
  passwordMin: 8,
  queryMax: 100,
  titleMin: 2,
  titleMax: 60,
  labelMax: 60,
  noteMax: 600,
  suggestionMin: 20,
  suggestionMax: 600,
  suggestionsPerDay: 10,
  stopsMax: 8,
  peopleMax: 20,
  packMax: 40,
  outingsMax: 200,
} as const;

export interface PlaceText {
  readonly name: string;
  /** Une ligne, celle qui donne envie. */
  readonly hook: string;
  readonly about: string;
  readonly todo: readonly string[];
  readonly tip: string;
}

export interface Point {
  readonly lat: number;
  readonly lng: number;
}

export interface Place extends Point {
  readonly id: string;
  readonly region: RegionCode;
  /** La première est l'envie principale. */
  readonly kinds: readonly Kind[];
  /** Temps à prévoir sur place, en heures. */
  readonly hours: number;
  /** Mois où l'on y est le mieux, de 1 à 12. */
  readonly months: readonly number[];
  readonly moment: Moment;
  /** `null` : à vérifier avant de partir. */
  readonly paid: boolean | null;
  /** 1 tranquille, 2 un peu de marche, 3 il faut grimper. */
  readonly effort: 1 | 2 | 3;
  readonly kids: boolean;
  /** Nom calligraphié sur l'image, le même dans toutes les langues. */
  readonly sign: string;
  readonly fr: PlaceText;
  readonly ar: PlaceText;
  readonly tn: PlaceText;
}

/** Une étape est un lieu de HKEYA, ou une pause que la personne nomme : déjeuner, baignade, visite à la famille. */
export interface Stop {
  readonly id: string;
  readonly placeId: string | null;
  readonly label: string;
  readonly minutes: number;
}

export interface PackItem {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
}

export interface Outing {
  readonly id: string;
  readonly title: string;
  /** AAAA-MM-JJ, dans le fuseau du téléphone. */
  readonly day: string;
  /** HH:MM */
  readonly startsAt: string;
  readonly from: RegionCode;
  readonly stops: readonly Stop[];
  readonly people: readonly string[];
  readonly pack: readonly PackItem[];
  readonly note: string;
  readonly updatedAt: string;
}

export interface Visit {
  readonly placeId: string;
  readonly day: string;
  readonly note: string;
}

export type SuggestionStatus = 'received' | 'accepted' | 'declined';

export interface SuggestionInput {
  readonly name: string;
  readonly region: RegionCode;
  readonly kind: Kind;
  readonly text: string;
}

export interface Suggestion extends SuggestionInput {
  readonly id: string;
  readonly status: SuggestionStatus;
  readonly createdAt: string;
}

export interface Me {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}
