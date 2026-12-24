import type {
  InboxItem,
  InboxKind,
  Lang,
  RegionCode,
  Segment,
  Story,
  StoryStatus,
  TellerSummary,
  ThemeCode,
  Visibility,
} from '@/lib/domain';

/** Ligne de la vue `story_cards`. */
export interface StoryRow {
  id: string;
  title: string;
  summary: string;
  lang: Lang;
  theme: ThemeCode;
  region: RegionCode | null;
  place: string;
  duration_ms: number;
  audio_path: string;
  segments: Segment[] | null;
  visibility: Visibility;
  status: StoryStatus;
  tile_seed: number;
  thanks_count: number;
  published_at: string;
  author_id: string;
  author_name: string;
  author_door: number;
  author_region: RegionCode | null;
}

/** Le chemin du fichier audio ne sort pas de cet adaptateur : on le retrouve par l'histoire. */
export const audioPaths = new Map<string, string>();

export function toStory(row: StoryRow): Story {
  audioPaths.set(row.id, row.audio_path);
  return {
    id: row.id,
    teller: { id: row.author_id, name: row.author_name, doorSeed: Number(row.author_door), region: row.author_region },
    title: row.title,
    summary: row.summary,
    lang: row.lang,
    theme: row.theme,
    region: row.region,
    place: row.place,
    durationMs: row.duration_ms,
    segments: row.segments?.length ? row.segments : null,
    visibility: row.visibility,
    status: row.status,
    tileSeed: Number(row.tile_seed),
    thanksCount: row.thanks_count,
    publishedAt: new Date(row.published_at).toISOString(),
    isSample: false,
  };
}

export interface TellerRow {
  id: string;
  name: string;
  door_seed: number;
  region: RegionCode | null;
}

export const toSummary = (row: TellerRow): TellerSummary => ({
  id: row.id,
  name: row.name,
  doorSeed: Number(row.door_seed),
  region: row.region,
});

export interface InboxRow {
  id: string;
  kind: InboxKind;
  created_at: string;
  read_at: string | null;
  actor: TellerRow | null;
  story: { id: string; title: string; theme: ThemeCode; tile_seed: number } | null;
}

export const toInboxItem = (row: InboxRow): InboxItem => ({
  id: row.id,
  kind: row.kind,
  actor: row.actor ? toSummary(row.actor) : null,
  story: row.story
    ? { id: row.story.id, title: row.story.title, theme: row.story.theme, tileSeed: Number(row.story.tile_seed) }
    : null,
  createdAt: new Date(row.created_at).toISOString(),
  readAt: row.read_at,
  isSample: false,
});
