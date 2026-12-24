import AsyncStorage from '@react-native-async-storage/async-storage';

import type { InboxItem, InboxSettings, Progress, RegionCode, ReportReason, Story } from '@/lib/domain';

export interface DemoUser {
  id: string;
  email: string;
  salt: string;
  hash: string;
  name: string;
  bio: string;
  region: RegionCode | null;
  doorSeed: number;
  createdAt: string;
}

/** Histoire enregistrée par la personne pendant la démonstration. */
type Writable<T> = { -readonly [K in keyof T]: T[K] };

export interface DemoStory extends Writable<Omit<Story, 'teller' | 'isSample'>> {
  tellerId: string;
  recording: string;
  /** Vrai dès la première mise en ligne : c'est elle qui fixe la date de publication. */
  wasPublic: boolean;
}

export interface UserSpace {
  saved: string[];
  thanked: string[];
  progress: Progress[];
  following: string[];
  blocked: string[];
  /** Histoires signalées : elles ne sont plus proposées. */
  hidden: string[];
  reports: { storyId?: string; tellerId?: string; reason: ReportReason; details: string; at: string }[];
  inbox: InboxItem[];
  inboxSettings: InboxSettings;
}

export interface DemoState {
  version: 1;
  installedAt: number;
  session: string | null;
  /** Compte dont le mot de passe peut être changé après « mot de passe oublié ». */
  recovering: string | null;
  users: DemoUser[];
  stories: DemoStory[];
  /** Journal des publications, histoires effacées comprises : c'est lui que compte la limite quotidienne. */
  published: { tellerId: string; recording: string; at: string }[];
  spaces: Record<string, UserSpace>;
}

export const DEMO_KEY = 'hkeya.demo.v1';

const empty = (): DemoState => ({
  version: 1,
  installedAt: Date.now(),
  session: null,
  recovering: null,
  users: [],
  stories: [],
  published: [],
  spaces: {},
});

/** Petite base locale : tout en mémoire, recopié sur l'appareil après chaque changement, dans l'ordre. */
export class DemoStore {
  private state: DemoState | null = null;
  private loading: Promise<DemoState> | null = null;
  private writing: Promise<void> = Promise.resolve();

  async read(): Promise<DemoState> {
    if (this.state) return this.state;
    this.loading ??= AsyncStorage.getItem(DEMO_KEY).then((raw) => {
      let state = empty();
      if (raw) {
        try {
          const saved = JSON.parse(raw) as DemoState;
          if (saved.version === 1) state = { ...state, ...saved };
        } catch {
          // Fichier illisible : on repart de zéro plutôt que de bloquer l'application.
        }
      }
      this.state = state;
      return state;
    });
    return this.loading;
  }

  async write<T>(change: (state: DemoState) => T): Promise<T> {
    const state = await this.read();
    const result = change(state);
    const snapshot = JSON.stringify(state);
    this.writing = this.writing.catch(() => undefined).then(() => AsyncStorage.setItem(DEMO_KEY, snapshot));
    await this.writing;
    return result;
  }

  async reset(): Promise<void> {
    // Laisse entrer dans la file les écritures déjà demandées : arrivées après l'effacement, elles ressusciteraient le compte.
    await this.read();
    await this.writing.catch(() => undefined);
    this.state = empty();
    this.loading = null;
    await AsyncStorage.removeItem(DEMO_KEY);
  }
}
