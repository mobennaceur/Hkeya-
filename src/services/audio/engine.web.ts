import type { PlayableSource } from '../ports';

import { type AudioEngine, type EngineStatus, SKIP_SECONDS } from './types';

/** Un navigateur n'a pas de réglage audio à changer. */
export const setPlaybackMode = async () => undefined;
export const setRecordingMode = async () => undefined;

/** Un centième de seconde de silence. */
const SILENCE =
  'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

/** Délai au bout duquel un son dont rien n'est venu, pas même la durée, se demande autrement. */
const SILENT_MS = 6000;

/** Metro transforme un fichier embarqué en adresse ; un enregistrement arrive déjà sous cette forme. */
const address = (source: PlayableSource) => (typeof source === 'object' ? source.uri : String(source));

/**
 * Un seul élément audio pour toute l'application. Safari n'accorde le son qu'à un élément lancé pendant un geste,
 * puis lui fait confiance : en le gardant, l'histoire suivante peut partir toute seule.
 */
function createWebEngine(): AudioEngine {
  const listeners = new Set<(status: EngineStatus) => void>();
  let audio: HTMLAudioElement | null = null;
  /** Adresse en cours. Tant qu'elle est vide, l'élément ne joue que du silence et personne n'est prévenu. */
  let current: string | null = null;
  /** Copie locale d'un son demandé d'un bloc, à libérer après usage. */
  let copy: string | null = null;
  /** Demande d'un bloc en cours. */
  let whole: AbortController | null = null;
  let patience: ReturnType<typeof setTimeout> | undefined;
  let wanted = false;

  const tell = (change: Partial<EngineStatus> = {}) => {
    if (!audio || !current) return;
    const waiting = !audio.paused && audio.readyState < audio.HAVE_FUTURE_DATA;
    const status: EngineStatus = {
      playing: !audio.paused && !audio.ended && !waiting,
      buffering: waiting,
      positionMs: Math.round(audio.currentTime * 1000),
      finished: false,
      error: null,
      ...change,
    };
    listeners.forEach((l) => l(status));
  };

  const start = () => {
    wanted = true;
    // Seul un refus du navigateur se signale ici : une pause arrivée avant le son n'est pas une panne,
    // et un son illisible déclenche déjà l'événement « error ».
    audio?.play().catch((e: Error) => e.name === 'NotAllowedError' && tell({ playing: false, error: e.name }));
    clearTimeout(patience);
    // Un iPhone attend parfois sans fin, sans rien signaler.
    if (audio?.readyState === 0) patience = setTimeout(() => wanted && void loadWhole(), SILENT_MS);
  };

  /** Le son arrive : plus rien à demander autrement. */
  const arrived = () => {
    clearTimeout(patience);
    whole?.abort();
    whole = null;
  };

  /** Safari refuse un son que le serveur ne sait pas envoyer par morceaux : on le demande alors d'un bloc. */
  const loadWhole = async () => {
    const source = current;
    if (!audio || !source) return;
    arrived();
    const asked = (whole = new AbortController());
    try {
      if (source.startsWith('blob:')) throw new Error('unreadable');
      const response = await fetch(source, { signal: asked.signal });
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      if (asked.signal.aborted) return;
      const at = audio.currentTime;
      current = copy = audio.src = URL.createObjectURL(blob);
      audio.currentTime = at;
      if (wanted) start();
    } catch (e) {
      if (!asked.signal.aborted) tell({ playing: false, error: String(e) });
    }
  };

  const get = () => {
    if (audio) return audio;
    audio = new Audio();
    audio.preservesPitch = true;
    for (const event of ['playing', 'pause', 'waiting', 'timeupdate', 'seeked']) {
      audio.addEventListener(event, () => tell());
    }
    audio.addEventListener('loadedmetadata', arrived);
    audio.addEventListener('ended', () => tell({ playing: false, finished: true }));
    audio.addEventListener('error', () => void loadWhole());
    return audio;
  };

  const forget = () => {
    arrived();
    if (copy) URL.revokeObjectURL(copy);
    current = copy = null;
  };

  const seek = (seconds: number) => {
    if (audio) audio.currentTime = Math.max(0, seconds);
  };

  /** Commandes du clavier, du casque et de l'écran verrouillé. */
  const describe = (about: { title: string; artist: string } | null) => {
    const session = navigator.mediaSession;
    if (!session) return;
    session.metadata = about && new MediaMetadata({ ...about, album: 'HKEYA' });
    const actions: [MediaSessionAction, () => void][] = [
      ['play', start],
      ['pause', () => audio?.pause()],
      ['seekbackward', () => seek((audio?.currentTime ?? 0) - SKIP_SECONDS)],
      ['seekforward', () => seek((audio?.currentTime ?? 0) + SKIP_SECONDS)],
    ];
    for (const [name, run] of actions) {
      try {
        session.setActionHandler(name, about && run);
      } catch {
        // Commande inconnue de ce navigateur.
      }
    }
  };

  return {
    prime() {
      if (audio) return;
      get().src = SILENCE;
      audio!.play().catch(() => undefined);
    },
    async load(source, about) {
      forget();
      wanted = false;
      const element = get();
      current = address(source);
      element.src = current;
      describe(about);
    },
    play: start,
    pause() {
      wanted = false;
      clearTimeout(patience);
      audio?.pause();
    },
    seek: async (ms) => seek(ms / 1000),
    setRate(rate) {
      if (audio) audio.defaultPlaybackRate = audio.playbackRate = rate;
    },
    unload() {
      forget();
      audio?.pause();
      audio?.removeAttribute('src');
      audio?.load();
      describe(null);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const audioEngine = createWebEngine();
