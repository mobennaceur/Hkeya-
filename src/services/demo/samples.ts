import type { InboxItem, RegionCode, Story, TellerSummary, ThemeCode, Lang } from '@/lib/domain';
import { seedOf } from '@/design-system/tile/glaze.ts';

import type { PlayableSource } from '../ports';

import raw from './stories.generated.json';

/** Contenu d'exemple : conteurs fictifs, récits écrits pour HKEYA, voix de synthèse. Rien ici ne vient d'une vraie personne. */
interface SampleTeller extends TellerSummary {
  readonly bio: string;
}

export const SAMPLE_TELLERS: readonly SampleTeller[] = [
  {
    id: 'demo-dar',
    name: 'Dar HKEYA',
    region: 'tunis',
    doorSeed: 0,
    bio: 'Légendes et grandes figures, dans les trois langues.',
  },
  { id: 'demo-mongia', name: 'خالتي منجية', region: 'kef', doorSeed: 10, bio: 'خرافات من الكاف، كيما سمعتهم من جدّتي.' },
  { id: 'demo-selma', name: 'Selma', region: 'tunis', doorSeed: 13, bio: 'Je collectionne les gestes de ma famille.' },
  { id: 'demo-youssef', name: 'يوسف', region: 'kebili', doorSeed: 19, bio: 'حكايات الواحة، وشويّة ضحك.' },
  { id: 'demo-hedi', name: 'Hédi', region: 'sousse', doorSeed: 34, bio: 'Le quartier, le foot, et le café du coin.' },
  { id: 'demo-salah', name: 'عم صالح', region: 'sfax', doorSeed: 25, bio: 'بحّار من قرقنة.' },
  { id: 'demo-nour', name: 'نور', region: 'abroad', doorSeed: 46, bio: 'بين مرسيليا وقابس.' },
];

const DAY = 86_400_000;

/** Les dates suivent l'installation : la démonstration ne vieillit pas. */
export function sampleStories(now: number): Story[] {
  return raw.map((s) => {
    const { id, name, region, doorSeed } = SAMPLE_TELLERS.find((x) => x.id === s.teller)!;
    return {
      id: s.id,
      teller: { id, name, region, doorSeed },
      title: s.title,
      summary: s.summary,
      lang: s.lang as Lang,
      theme: s.theme as ThemeCode,
      region: s.region as RegionCode,
      place: s.place,
      durationMs: s.durationMs,
      segments: s.segments,
      visibility: 'public',
      status: 'published',
      tileSeed: TILE_SEEDS[s.id] ?? seedOf(s.id),
      thanksCount: 0,
      publishedAt: new Date(now - s.daysAgo * DAY - 3_600_000).toISOString(),
      isSample: true,
    };
  });
}

/** Carreaux choisis à la main pour que le premier mur soit varié. */
const TILE_SEEDS: Record<string, number> = {
  'demo-elyssa': 0,
  'demo-sissi': 0,
  'demo-jasmin': 0,
  'demo-jha': 2,
  'demo-radio78': 3,
  'demo-charfia': 1,
  'demo-harissa': 0,
  'demo-cassette': 0,
  'demo-aziza': 5,
  'demo-houma': 2,
  'demo-lotos': 2,
  'demo-oasis': 1,
};

export const SAMPLE_AUDIO: Record<string, PlayableSource> = {
  'demo-elyssa': require('@/assets/demo/audio/elyssa.mp3'),
  'demo-sissi': require('@/assets/demo/audio/sissi.mp3'),
  'demo-jasmin': require('@/assets/demo/audio/jasmin.mp3'),
  'demo-jha': require('@/assets/demo/audio/jha.mp3'),
  'demo-radio78': require('@/assets/demo/audio/radio78.mp3'),
  'demo-charfia': require('@/assets/demo/audio/charfia.mp3'),
  'demo-harissa': require('@/assets/demo/audio/harissa.mp3'),
  'demo-cassette': require('@/assets/demo/audio/cassette.mp3'),
  'demo-aziza': require('@/assets/demo/audio/aziza.mp3'),
  'demo-houma': require('@/assets/demo/audio/houma.mp3'),
  'demo-lotos': require('@/assets/demo/audio/lotos.mp3'),
  'demo-oasis': require('@/assets/demo/audio/oasis.mp3'),
};

/** Premières notifications d'un compte de démonstration. */
export function firstInbox(now: number, stories: readonly Story[]): InboxItem[] {
  const story = stories.find((s) => s.id === 'demo-elyssa')!;
  return [
    {
      id: 'welcome',
      kind: 'welcome',
      actor: null,
      story: null,
      createdAt: new Date(now).toISOString(),
      readAt: null,
      isSample: false,
    },
    {
      id: 'sample-new-story',
      kind: 'new_story',
      actor: story.teller,
      story: { id: story.id, title: story.title, theme: story.theme, tileSeed: story.tileSeed },
      createdAt: story.publishedAt,
      readAt: null,
      isSample: true,
    },
  ];
}
