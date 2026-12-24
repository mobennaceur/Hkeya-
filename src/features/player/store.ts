import { onlineManager } from '@tanstack/react-query';
import { create } from 'zustand';

import { toast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { progressOf, resumeMsOf, saveProgress } from '@/features/library/progress';
import { usePreferences } from '@/features/preferences/store';
import { i18nFor } from '@/i18n';
import type { Story } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { backend } from '@/services';
import type { AudioEngine, EngineStatus } from '@/services/audio/types';
import { isAppError } from '@/services/errors';

export type Sleep = { kind: 'end' } | { kind: 'at'; at: number; minutes: number } | null;
export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';

interface PlayerState {
  story: Story | null;
  /** Histoires qui suivent, si l'enchaînement est activé ou si la personne appuie sur « suivante ». */
  queue: readonly Story[];
  status: PlayerStatus;
  /** Pourquoi le son ne vient pas : la réponse n'est pas la même s'il manque le réseau ou si le fichier est abîmé. */
  cause: 'network' | 'audio' | null;
  positionMs: number;
  sleep: Sleep;
}

interface OpenOptions {
  queue?: readonly Story[];
  /** Par défaut, on reprend là où la personne s'était arrêtée. */
  fromMs?: number;
}

export const usePlayer = create<PlayerState>()(() => ({
  story: null,
  queue: [],
  status: 'idle',
  cause: null,
  positionMs: 0,
  sleep: null,
}));

const SAVE_EVERY_MS = 10_000;
/** Une histoire est finie si l'on s'arrête dans ses deux dernières secondes. */
const END_MARGIN_MS = 2000;

let engine: AudioEngine;
let savedAt = 0;
/** Numéro d'ouverture : une réponse tardive du serveur ne doit pas remplacer l'histoire choisie entre-temps. */
let ticket = 0;
/** Ouverture dont le son est en place. Tant qu'elle diffère de `ticket`, le moteur parle encore de l'histoire d'avant. */
let loadedTicket = 0;
/** Ouverture dont on a entendu quelque chose : passé ce point, un silence est une vraie pause. */
let heardTicket = 0;
let completedTicket = 0;
/** Ce que la personne a demandé en dernier. Distingue « le son arrive » de « on est en pause ». */
let wanted = false;

const t = () => i18nFor(usePreferences.getState().locale).t;

function remember(completed = false) {
  const { story, positionMs } = usePlayer.getState();
  if (!story) return;
  savedAt = positionMs;
  const now = new Date().toISOString();
  void saveProgress({
    storyId: story.id,
    positionMs: completed ? 0 : positionMs,
    completedAt: completed ? now : null,
    updatedAt: now,
  });
}

function complete() {
  if (completedTicket === ticket) return;
  completedTicket = ticket;
  const { story } = usePlayer.getState();
  const already = story && progressOf(story.id)?.completedAt;
  remember(true);
  haptics.success();
  // Le carreau ne se pose qu'une fois.
  if (!already) toast(t().player.tilePlaced, 'wall');
}

function fail(error?: unknown) {
  wanted = false;
  usePlayer.setState({
    status: 'error',
    cause: isAppError(error, 'network') || !onlineManager.isOnline() ? 'network' : 'audio',
  });
}

function onStatus(s: EngineStatus) {
  const state = usePlayer.getState();
  if (!state.story || state.status === 'idle' || loadedTicket !== ticket) return;
  if (s.error) return fail();

  const { durationMs } = state.story;
  if (s.finished) {
    if (state.status === 'ended') return;
    wanted = false;
    usePlayer.setState({ status: 'ended', positionMs: durationMs });
    complete();
    const { sleep, queue } = usePlayer.getState();
    if (sleep?.kind === 'end') {
      usePlayer.setState({ sleep: null });
      toast(t().player.sleepDone, 'moon');
    } else if (usePreferences.getState().autoNext && queue[0]) {
      void player.next();
    }
    return;
  }

  if (s.playing) heardTicket = ticket;
  // Les premiers états reçus après un chargement disent « ni lecture, ni attente » : ce n'est pas encore une pause.
  const stopped = heardTicket === ticket && (state.status === 'playing' || state.status === 'loading');
  const status: PlayerStatus = s.playing
    ? 'playing'
    : s.buffering && wanted
      ? 'loading'
      : stopped
        ? 'paused'
        : state.status;
  const positionMs = s.playing || status === 'paused' ? Math.min(s.positionMs, durationMs) : state.positionMs;
  usePlayer.setState({ status, positionMs });

  if (status === 'playing') {
    if (positionMs >= durationMs - END_MARGIN_MS) complete();
    else if (Math.abs(positionMs - savedAt) >= SAVE_EVERY_MS) remember();
    if (state.sleep?.kind === 'at' && Date.now() >= state.sleep.at) {
      player.pause();
      usePlayer.setState({ sleep: null });
      toast(t().player.sleepDone, 'moon');
    }
  }
}

export const player = {
  /** Branche le moteur audio. Appelé une fois au démarrage, ou par un test. */
  connect(next: AudioEngine): () => void {
    engine = next;
    return engine.subscribe(onStatus);
  },

  async open(story: Story, { queue = [], fromMs }: OpenOptions = {}) {
    if (usePlayer.getState().status === 'playing') remember();
    const mine = ++ticket;
    // Dans le geste, avant toute attente : l'histoire d'avant se tait, et le navigateur accorde le son.
    engine.pause();
    engine.prime();
    wanted = true;
    const asked = fromMs ?? resumeMsOf(progressOf(story.id));
    const start = asked >= story.durationMs - END_MARGIN_MS ? 0 : asked;
    savedAt = start;
    usePlayer.setState({
      story,
      queue: queue.filter((s) => s.id !== story.id),
      status: 'loading',
      cause: null,
      positionMs: start,
    });
    try {
      const source = await backend.stories.audio(story);
      if (mine !== ticket) return;
      await engine.load(source, { title: story.title, artist: story.teller.name });
      if (mine !== ticket) return;
      loadedTicket = mine;
      engine.setRate(usePreferences.getState().playbackRate);
      // Relue ici : la personne a pu déplacer le curseur, ou demander une pause, pendant le chargement.
      const { positionMs } = usePlayer.getState();
      if (positionMs > 0) await engine.seek(positionMs);
      if (mine === ticket && wanted) engine.play();
    } catch (error) {
      if (mine === ticket) fail(error);
    }
  },

  play() {
    const { story, queue, status, positionMs, sleep } = usePlayer.getState();
    if (!story) return;
    // Une minuterie échue pendant la pause a fait son travail : elle ne doit pas couper la reprise.
    if (sleep?.kind === 'at' && Date.now() >= sleep.at) usePlayer.setState({ sleep: null });
    if (status === 'ended') void player.open(story, { queue, fromMs: 0 });
    else if (status === 'error') void player.open(story, { queue, fromMs: positionMs });
    else {
      wanted = true;
      if (loadedTicket === ticket) engine.play();
      else usePlayer.setState({ status: 'loading' });
    }
  },

  pause() {
    wanted = false;
    engine.pause();
    const { story, status } = usePlayer.getState();
    // Finie, elle le reste. En panne aussi : la dire en pause ferait croire qu'il suffit de reprendre.
    if (!story || status === 'ended' || status === 'error') return;
    usePlayer.setState({ status: 'paused' });
    remember();
  },

  toggle() {
    const { status } = usePlayer.getState();
    if (status === 'playing' || status === 'loading') player.pause();
    else player.play();
  },

  async seek(ms: number) {
    const { story, status } = usePlayer.getState();
    if (!story) return;
    const to = Math.max(0, Math.min(ms, story.durationMs - 250));
    usePlayer.setState({ positionMs: to, status: status === 'ended' ? 'paused' : status });
    if (loadedTicket !== ticket) return;
    const mine = ticket;
    await engine.seek(to);
    // Une autre histoire a pu être choisie pendant le déplacement : celle-ci ne se remet pas à parler.
    if (status !== 'ended' || mine !== ticket) return;
    wanted = true;
    engine.play();
  },

  skip: (deltaMs: number) => player.seek(usePlayer.getState().positionMs + deltaMs),

  async next() {
    const [following, ...rest] = usePlayer.getState().queue;
    if (following) await player.open(following, { queue: rest });
  },

  setRate(rate: number) {
    usePreferences.getState().set({ playbackRate: rate });
    engine.setRate(rate);
  },

  setSleep: (sleep: Sleep) => usePlayer.setState({ sleep }),

  close() {
    if (usePlayer.getState().status === 'playing') remember();
    ticket++;
    wanted = false;
    engine?.unload();
    usePlayer.setState({ story: null, queue: [], status: 'idle', cause: null, positionMs: 0, sleep: null });
  },
};

/** Une déconnexion arrête l'écoute, sans rien noter : la suite se passerait déjà hors du compte. */
useSession.subscribe((now, before) => {
  if (!before.session || now.session?.userId === before.session.userId) return;
  usePlayer.setState({ status: 'paused' });
  player.close();
});

/** Écoute, met en pause ou reprend, selon ce qui joue déjà. */
export function playOrToggle(story: Story, options: OpenOptions = {}) {
  haptics.press();
  if (usePlayer.getState().story?.id === story.id) player.toggle();
  else void player.open(story, options);
}
