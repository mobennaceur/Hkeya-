import type {
  InboxItem, InboxSettings, Lang, Me, Progress, RegionCode, ReportReason, Story, Teller, TellerSummary, ThemeCode, Visibility,
} from '@/lib/domain'; // prettier-ignore

/**
 * Contrat entre l'application et sa source de données.
 * Deux adaptateurs le remplissent : `demo` (cet appareil) et `supabase` (serveur).
 * La même suite de tests vérifie les deux, donc un écran n'a jamais à savoir lequel répond.
 */

export interface Session {
  readonly userId: string;
  readonly email: string;
}

export interface AuthGateway {
  /** Personne connectée sur cet appareil. Répond aussi sans réseau. */
  session(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  /** `confirmEmail` : le serveur attend que la personne ouvre le lien reçu. */
  signUp(input: { name: string; email: string; password: string }): Promise<'signedIn' | 'confirmEmail'>;
  signIn(input: { email: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
  /** `demo` : aucun message ne part, l'écran doit le dire. */
  requestPasswordReset(email: string): Promise<'email' | 'demo'>;
  /** Traite un lien reçu par e-mail. `null` si l'adresse ne concerne pas le compte. */
  acceptLink(url: string): Promise<'recovery' | 'confirmed' | null>;
  setPassword(password: string): Promise<void>;
  deleteAccount(): Promise<void>;
}

export type StoryLength = 'short' | 'medium' | 'long';
export type StorySort = 'recent' | 'thanked';

export interface StoryFilters {
  readonly q?: string;
  readonly theme?: ThemeCode | null;
  readonly region?: RegionCode | null;
  readonly langs?: readonly Lang[];
  readonly length?: StoryLength | null;
  readonly sort?: StorySort;
  readonly tellerId?: string;
}

export interface Page<T> {
  readonly items: readonly T[];
  /** Repère de la page suivante, `null` à la fin. */
  readonly next: string | null;
}

export interface PublishInput {
  /** Référence d'un enregistrement gardé par `recordings`. La même référence envoyée deux fois donne la même histoire. */
  readonly recording: string;
  readonly durationMs: number;
  readonly title: string;
  readonly summary: string;
  readonly lang: Lang;
  readonly theme: ThemeCode;
  readonly region: RegionCode | null;
  readonly place: string;
  readonly visibility: Visibility;
}

/** Ce que la personne écrit et choisit autour de sa voix. */
export type StoryForm = Omit<PublishInput, 'recording' | 'durationMs'>;
export type StoryPatch = Partial<StoryForm>;
export const formOf = ({ recording: _recording, durationMs: _durationMs, ...form }: PublishInput): StoryForm => form;

/** Ce que le lecteur audio sait ouvrir : un fichier embarqué ou une adresse. */
export type PlayableSource = number | { readonly uri: string };

export interface StoriesGateway {
  list(filters: StoryFilters, cursor?: string | null): Promise<Page<Story>>;
  /** Même histoire pour tout le monde pendant une journée, de préférence dans la langue demandée. */
  ofTheDay(day: string, lang: Lang): Promise<Story | null>;
  byId(id: string): Promise<Story>;
  byIds(ids: readonly string[]): Promise<readonly Story[]>;
  mine(): Promise<readonly Story[]>;
  publish(input: PublishInput): Promise<Story>;
  update(id: string, patch: StoryPatch): Promise<Story>;
  remove(id: string): Promise<void>;
  audio(story: Story): Promise<PlayableSource>;
}

export interface LibraryGateway {
  savedIds(): Promise<readonly string[]>;
  setSaved(storyId: string, on: boolean): Promise<void>;
  thankedIds(): Promise<readonly string[]>;
  setThanked(storyId: string, on: boolean): Promise<void>;
  progress(): Promise<readonly Progress[]>;
  /**
   * Fusionne : une histoire terminée le reste, même réécoutée depuis le début. `userId` dit de qui sont ces écoutes :
   * parties tard, elles ne doivent pas arriver sur le compte ouvert entre-temps.
   */
  saveProgress(entries: readonly Progress[], userId: string): Promise<void>;
}

export interface ProfilePatch {
  readonly name?: string;
  readonly bio?: string;
  readonly region?: RegionCode | null;
  readonly doorSeed?: number;
}

export interface PeopleGateway {
  me(): Promise<Me>;
  updateMe(patch: ProfilePatch): Promise<Me>;
  teller(id: string): Promise<Teller>;
  followingIds(): Promise<readonly string[]>;
  /** Fiches des personnes suivies, la dernière en tête. */
  following(): Promise<readonly TellerSummary[]>;
  setFollowing(tellerId: string, on: boolean): Promise<void>;
  blocked(): Promise<readonly TellerSummary[]>;
  setBlocked(tellerId: string, on: boolean): Promise<void>;
}

export interface InboxGateway {
  list(): Promise<readonly InboxItem[]>;
  /** Sans identifiant : toutes. */
  markRead(id?: string): Promise<void>;
  settings(): Promise<InboxSettings>;
  saveSettings(settings: InboxSettings): Promise<void>;
}

export interface ReportInput {
  readonly storyId?: string;
  readonly tellerId?: string;
  readonly reason: ReportReason;
  readonly details: string;
}

export interface SafetyGateway {
  report(input: ReportInput): Promise<void>;
}

/** Commandes propres à la démonstration, absentes en production. */
export interface DemoControls {
  offline(): boolean;
  setOffline(on: boolean): void;
  reset(): Promise<void>;
}

export interface Backend {
  readonly kind: 'demo' | 'supabase';
  /** Échoue si la source de données ne répond pas. */
  ping(): Promise<void>;
  readonly auth: AuthGateway;
  readonly stories: StoriesGateway;
  readonly library: LibraryGateway;
  readonly people: PeopleGateway;
  readonly inbox: InboxGateway;
  readonly safety: SafetyGateway;
  readonly demo?: DemoControls;
}
