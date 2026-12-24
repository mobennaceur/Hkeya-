import type { PlayableSource } from '../ports';

export interface EngineStatus {
  readonly playing: boolean;
  readonly buffering: boolean;
  readonly positionMs: number;
  readonly finished: boolean;
  readonly error: string | null;
}

/** Le lecteur de l'application ne connaît que ceci. Les tests branchent un moteur factice, l'application celui du téléphone ou du navigateur. */
export interface AudioEngine {
  /** Appelé pendant le geste, avant toute attente. Un navigateur n'accorde le son qu'à ce moment-là. */
  prime(): void;
  load(source: PlayableSource, about: { title: string; artist: string }): Promise<void>;
  play(): void;
  pause(): void;
  seek(ms: number): Promise<void>;
  setRate(rate: number): void;
  unload(): void;
  subscribe(listener: (status: EngineStatus) => void): () => void;
}

/** Recul et avance, dans l'application comme sur l'écran verrouillé. */
export const SKIP_SECONDS = 15;
