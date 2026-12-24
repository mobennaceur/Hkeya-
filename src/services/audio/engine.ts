import { type AudioPlayer, type AudioStatus, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { type AudioEngine, type EngineStatus, SKIP_SECONDS } from './types';

const UPDATE_MS = 250;
/** Passé ce délai, on démarre quand même : mieux vaut repartir du début que d'attendre sans fin. */
const READY_TIMEOUT_MS = 8000;

/**
 * Lecture en arrière-plan, bouton silencieux ignoré. « Persistent » : une musique arrêtée pour écouter une histoire
 * ne repart pas toute seule à la première pause.
 */
export const setPlaybackMode = () =>
  setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMixPersistent',
    allowsRecording: false,
  });

export const setRecordingMode = () =>
  setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'doNotMix',
    allowsRecording: true,
  });

function createExpoEngine(): AudioEngine {
  let player: AudioPlayer | null = null;
  let rate = 1;
  /** Numéro de chargement : fermer le lecteur pendant un réglage du son annule celui qui attendait. */
  let loads = 0;
  /** Dernier déplacement demandé, tant que le son n'y est pas. S'il est lent à venir, on l'y conduit dès qu'il est prêt. */
  let move: { seconds: number; done?: Promise<void> } | null = null;
  const listeners = new Set<(status: EngineStatus) => void>();

  const follow = (p: AudioPlayer, to: NonNullable<typeof move>) => {
    const arrived = () => {
      if (move === to) move = null;
    };
    return (to.done ??= p.seekTo(to.seconds).then(arrived, arrived));
  };

  const forward = (from: AudioPlayer, s: AudioStatus) => {
    // Un lecteur fermé parle encore : sa panne tardive n'est pas celle de l'histoire suivante.
    if (from !== player) return;
    if (move && !s.error) {
      // Tant que le déplacement n'est pas fait, la position lue est fausse : la transmettre effacerait celle de la personne.
      if (s.isLoaded) void follow(from, move);
      return;
    }
    // Une reprise décidée par le système, après un appel par exemple, peut revenir à la vitesse normale.
    if (s.playing && Math.abs(s.playbackRate - rate) > 0.01) player?.setPlaybackRate(rate, 'high');
    const status: EngineStatus = {
      // Sur Android, « playing » veut dire « on a demandé à jouer », y compris pendant que le son arrive.
      playing: s.playing && !s.isBuffering,
      buffering: s.isBuffering,
      positionMs: Math.round(s.currentTime * 1000),
      finished: s.didJustFinish,
      error: s.error,
    };
    listeners.forEach((l) => l(status));
  };

  /** Un seul lecteur à la fois. Il garde la main sur le son pendant les pauses, et la rend quand on le ferme. */
  const get = () => {
    if (!player) {
      const created = createAudioPlayer(null, { updateInterval: UPDATE_MS, keepAudioSessionActive: true });
      created.addListener('playbackStatusUpdate', (s) => forward(created, s));
      player = created;
    }
    return player;
  };

  /** iOS perd un déplacement demandé avant que le son soit prêt : on attend le bon moment. */
  const ready = (p: AudioPlayer) =>
    new Promise<void>((resolve) => {
      if (p.isLoaded) return resolve();
      const done = () => {
        clearTimeout(timer);
        subscription.remove();
        resolve();
      };
      const timer = setTimeout(done, READY_TIMEOUT_MS);
      const subscription = p.addListener('playbackStatusUpdate', (s) => {
        if (s.isLoaded || s.error) done();
      });
    });

  return {
    prime: () => undefined,
    async load(source, { title, artist }) {
      const mine = ++loads;
      move = null;
      await setPlaybackMode();
      if (mine !== loads) return;
      const p = get();
      p.replace(source);
      p.setActiveForLockScreen(
        true,
        { title, artist, albumTitle: 'HKEYA' },
        {
          showSeekBackward: true,
          showSeekForward: true,
          seekBackwardIntervalSeconds: SKIP_SECONDS,
          seekForwardIntervalSeconds: SKIP_SECONDS,
        },
      );
    },
    play: () => player?.play(),
    pause: () => player?.pause(),
    async seek(ms) {
      const p = player;
      if (!p) return;
      const mine = { seconds: ms / 1000 };
      move = mine;
      await ready(p);
      // Un autre lecteur, ou un déplacement demandé depuis : celui-ci n'a plus lieu d'être.
      if (p === player && move === mine && p.isLoaded) await follow(p, mine);
    },
    setRate(next) {
      rate = next;
      player?.setPlaybackRate(next, 'high');
    },
    unload() {
      loads++;
      move = null;
      const closed = player;
      player = null;
      if (!closed) return;
      closed.pause();
      closed.clearLockScreenControls();
      closed.remove();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const audioEngine = createExpoEngine();
