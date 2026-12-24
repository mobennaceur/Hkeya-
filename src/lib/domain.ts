/** Vocabulaire métier partagé par toute l'application. Une valeur ajoutée ici doit l'être aussi dans supabase/migrations. */

export const LANGS = ['tn', 'ar', 'fr'] as const;
/** Langue dans laquelle une histoire est dite. `tn` = derja. */
export type Lang = (typeof LANGS)[number];

export const THEMES = ['khrafa', 'dhikra', 'houma', 'koujina', 'bhar', 'ghorba', 'ousoura', 'dohk', 'koura'] as const;
export type ThemeCode = (typeof THEMES)[number];

/** Les 24 gouvernorats, du nord au sud, puis l'étranger. */
export const REGIONS = [
  'tunis', 'ariana', 'benarous', 'manouba', 'bizerte', 'nabeul', 'zaghouan', 'beja', 'jendouba', 'kef', 'siliana', 'sousse',
  'monastir', 'mahdia', 'kairouan', 'kasserine', 'sidibouzid', 'sfax', 'gafsa', 'tozeur', 'kebili', 'gabes', 'medenine',
  'tataouine', 'abroad',
] as const; // prettier-ignore
export type RegionCode = (typeof REGIONS)[number];

export const VISIBILITIES = ['public', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const REPORT_REASONS = ['hate', 'privacy', 'copyright', 'false', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const LIMITS = {
  /** Durée maximale d'une histoire enregistrée. */
  maxRecordingMs: 10 * 60 * 1000,
  minRecordingMs: 3 * 1000,
  titleMin: 2,
  titleMax: 80,
  summaryMax: 240,
  placeMax: 40,
  nameMin: 2,
  nameMax: 40,
  bioMax: 160,
  passwordMin: 8,
  pageSize: 12,
  /** Au-delà, une recherche coûte plus qu'elle n'aide. */
  queryMax: 100,
  storiesPerDay: 20,
  reportsPerDay: 20,
  /** Signalements de personnes différentes qui retirent une histoire en attendant une relecture. */
  reportsToReview: 3,
  /** Un compte plus jeune ne compte pas dans ce total. */
  reporterMinAgeMs: 86_400_000,
} as const;

/** Une phrase du texte, synchronisée avec la voix. */
export interface Segment {
  /** début, en ms */
  readonly s: number;
  /** fin, en ms */
  readonly e: number;
  readonly t: string;
}

export interface TellerSummary {
  readonly id: string;
  readonly name: string;
  readonly doorSeed: number;
  readonly region: RegionCode | null;
}

export interface Teller extends TellerSummary {
  readonly bio: string;
  readonly isSample: boolean;
  readonly storyCount: number;
  readonly followerCount: number;
}

export type StoryStatus = 'published' | 'review' | 'removed';

export interface Story {
  readonly id: string;
  readonly teller: TellerSummary;
  readonly title: string;
  readonly summary: string;
  readonly lang: Lang;
  readonly theme: ThemeCode;
  readonly region: RegionCode | null;
  readonly place: string;
  readonly durationMs: number;
  readonly segments: readonly Segment[] | null;
  readonly visibility: Visibility;
  readonly status: StoryStatus;
  readonly tileSeed: number;
  readonly thanksCount: number;
  readonly publishedAt: string;
  /** Contenu d'exemple livré avec l'application, jamais confondu avec une vraie histoire. */
  readonly isSample: boolean;
}

export interface Progress {
  readonly storyId: string;
  readonly positionMs: number;
  readonly completedAt: string | null;
  readonly updatedAt: string;
}

export type InboxKind = 'welcome' | 'new_story' | 'thanks' | 'follow' | 'review';

export interface InboxItem {
  readonly id: string;
  readonly kind: InboxKind;
  readonly actor: TellerSummary | null;
  readonly story: {
    readonly id: string;
    readonly title: string;
    readonly theme: ThemeCode;
    readonly tileSeed: number;
  } | null;
  readonly createdAt: string;
  readonly readAt: string | null;
  readonly isSample: boolean;
}

export interface InboxSettings {
  readonly newStories: boolean;
  readonly thanks: boolean;
  readonly follows: boolean;
}

export interface Me extends Teller {
  readonly email: string;
}
