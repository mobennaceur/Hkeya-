import { act } from '@testing-library/react-native';

import { useToast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { useGuestProgress } from '@/features/library/progress';
import { player, playOrToggle, usePlayer } from '@/features/player/store';
import { usePreferences } from '@/features/preferences/store';
import type { Story } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import type { AudioEngine, EngineStatus } from '@/services/audio/types';

/** Moteur factice : on lui dicte ce que le haut-parleur ferait. */
function fakeEngine() {
  let listener: (s: EngineStatus) => void = () => undefined;
  const calls: string[] = [];
  const engine: AudioEngine = {
    prime: () => void calls.push('prime'),
    load: async (_source, { title }) => void calls.push(`load ${title}`),
    play: () => void calls.push('play'),
    pause: () => void calls.push('pause'),
    seek: async (ms) => void calls.push(`seek ${ms}`),
    setRate: (rate) => void calls.push(`rate ${rate}`),
    unload: () => void calls.push('unload'),
    subscribe: (l) => {
      listener = l;
      return () => undefined;
    },
  };
  const say = (s: Partial<EngineStatus>) =>
    act(() => listener({ playing: true, buffering: false, positionMs: 0, finished: false, error: null, ...s }));
  return { engine, calls, say };
}

let stories: readonly Story[];
let speaker: ReturnType<typeof fakeEngine>;
const saved = (id: string) => useGuestProgress.getState().entries.find((e) => e.storyId === id);
const state = () => usePlayer.getState();

beforeAll(async () => {
  stories = (await backend.stories.list({})).items;
});
beforeEach(() => {
  speaker = fakeEngine();
  player.connect(speaker.engine);
  player.close();
  speaker.calls.length = 0;
  useGuestProgress.setState({ entries: [] });
  usePreferences.getState().set({ autoNext: false, playbackRate: 1 });
});

describe('lecteur', () => {
  it('charge, joue, met en pause et retient l’endroit', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    // Le son se demande pendant le geste, avant toute attente : un navigateur le refuserait ensuite.
    expect(speaker.calls).toEqual(['pause', 'prime', `load ${story.title}`, 'rate 1', 'play']);
    expect(state().status).toBe('loading');
    speaker.say({ playing: false });
    expect(state().status).toBe('loading');
    speaker.say({ positionMs: 4000 });
    expect(state()).toMatchObject({ status: 'playing', positionMs: 4000 });
    player.toggle();
    expect(state().status).toBe('paused');
    expect(saved(story.id)).toMatchObject({ positionMs: 4000, completedAt: null });
  });

  it('retient l’avancement toutes les dix secondes, pas à chaque instant', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 9000 });
    expect(saved(story.id)).toBeUndefined();
    speaker.say({ positionMs: 10_500 });
    expect(saved(story.id)?.positionMs).toBe(10_500);
    speaker.say({ positionMs: 12_000 });
    expect(saved(story.id)?.positionMs).toBe(10_500);
  });

  it('retient aussi un retour en arrière', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 30_000 });
    expect(saved(story.id)?.positionMs).toBe(30_000);
    await player.seek(5000);
    speaker.say({ positionMs: 5200 });
    expect(saved(story.id)?.positionMs).toBe(5200);
  });

  it('pose le carreau une seule fois, à la fin de l’histoire', async () => {
    const [story] = stories as [Story];
    const buzz = jest.spyOn(haptics, 'success');
    await player.open(story);
    speaker.say({ positionMs: story.durationMs - 3000 });
    expect(saved(story.id)?.completedAt).toBeNull();
    speaker.say({ positionMs: story.durationMs - 1500 });
    speaker.say({ positionMs: story.durationMs - 1250 });
    const at = saved(story.id)?.completedAt;
    expect(at).toEqual(expect.any(String));
    // Finie, elle se réécoute depuis le début.
    expect(saved(story.id)?.positionMs).toBe(0);
    expect(useToast.getState().current?.icon).toBe('wall');
    useToast.setState({ current: null });
    speaker.say({ playing: false, finished: true, positionMs: story.durationMs });
    speaker.say({ playing: false, finished: true, positionMs: story.durationMs });
    expect(state().status).toBe('ended');
    expect(useToast.getState().current).toBeNull();
    expect(saved(story.id)?.completedAt).toBe(at);
    // Une seule vibration, pas une à chaque état reçu dans les deux dernières secondes.
    expect(buzz).toHaveBeenCalledTimes(1);
    buzz.mockRestore();
  });

  it('réécouter depuis le début ne retire pas le carreau', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ playing: false, finished: true, positionMs: story.durationMs });
    const at = saved(story.id)?.completedAt;
    player.play();
    await act(async () => undefined);
    speaker.say({ positionMs: 11_000 });
    expect(saved(story.id)).toMatchObject({ positionMs: 11_000, completedAt: at });
  });

  it('réécouter garde la suite prévue', async () => {
    const [a, b] = stories as [Story, Story];
    await player.open(a, { queue: [a, b] });
    speaker.say({ playing: false, finished: true, positionMs: a.durationMs });
    player.play();
    await act(async () => undefined);
    expect(state().queue.map((s) => s.id)).toEqual([b.id]);
  });

  it('un curseur déplacé après la fin relance l’écoute à cet endroit', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ playing: false, finished: true, positionMs: story.durationMs });
    await player.seek(10_000);
    expect(speaker.calls.slice(-2)).toEqual(['seek 10000', 'play']);
    speaker.say({ positionMs: 10_100 });
    expect(state()).toMatchObject({ status: 'playing', positionMs: 10_100 });
  });

  it('reprend à l’endroit laissé, ou au début si l’histoire était finie', async () => {
    const [story] = stories as [Story];
    await player.open(story, { fromMs: 20_000 });
    expect(speaker.calls).toContain('seek 20000');
    await player.open(story, { fromMs: story.durationMs });
    expect(state().positionMs).toBe(0);
  });

  it('« Écouter » depuis n’importe quelle liste reprend où l’on en était', async () => {
    const [a, b] = stories as [Story, Story];
    await player.open(a);
    speaker.say({ positionMs: 25_000 });
    player.pause();
    await player.open(b);
    playOrToggle(a);
    await act(async () => undefined);
    expect(state()).toMatchObject({ positionMs: 25_000 });
    expect(state().story?.id).toBe(a.id);
    expect(speaker.calls).toContain('seek 25000');
  });

  it('garde la dernière histoire choisie quand deux ouvertures se croisent', async () => {
    const [a, b] = stories as [Story, Story];
    const audio = jest.spyOn(backend.stories, 'audio');
    let releaseA = () => {};
    audio.mockImplementationOnce(() => new Promise((resolve) => (releaseA = () => resolve({ uri: 'a' }))));
    const first = player.open(a);
    await player.open(b);
    releaseA();
    await first;
    expect(state().story?.id).toBe(b.id);
    expect(speaker.calls.filter((c) => c.startsWith('load'))).toEqual([`load ${b.title}`]);
    audio.mockRestore();
  });

  it('signale une panne, puis repart d’où elle en était', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 15_000 });
    speaker.say({ playing: false, error: 'réseau' });
    expect(state()).toMatchObject({ status: 'error', positionMs: 15_000 });
    speaker.calls.length = 0;
    player.play();
    await act(async () => undefined);
    expect(speaker.calls).toEqual(['pause', 'prime', `load ${story.title}`, 'rate 1', 'seek 15000', 'play']);
  });

  it('une panne reste une panne quand autre chose demande le silence : « Écouter » recharge vraiment', async () => {
    const [story] = stories as [Story];
    const audio = jest.spyOn(backend.stories, 'audio').mockRejectedValueOnce(new AppError('network'));
    await player.open(story);
    audio.mockRestore();
    // Réécouter sa propre prise coupe le lecteur, sans regarder où il en est.
    player.pause();
    expect(state()).toMatchObject({ status: 'error', cause: 'network' });
    speaker.calls.length = 0;
    player.toggle();
    await act(async () => undefined);
    expect(speaker.calls).toContain(`load ${story.title}`);
  });

  it('explique qu’une histoire est introuvable, et distingue un réseau absent d’un fichier abîmé', async () => {
    const [story] = stories as [Story];
    await player.open({ ...story, id: 'disparue' });
    expect(state()).toMatchObject({ status: 'error', cause: 'audio' });
    const audio = jest.spyOn(backend.stories, 'audio').mockRejectedValueOnce(new AppError('network'));
    await player.open(story);
    expect(state()).toMatchObject({ status: 'error', cause: 'network' });
    audio.mockRestore();
  });

  describe('changer d’histoire', () => {
    /** Ouvre `story` avec un serveur lent : rend de quoi le laisser répondre. */
    const slowly = (story: Story, options?: Parameters<typeof player.open>[1]) => {
      let answer = () => {};
      const audio = jest
        .spyOn(backend.stories, 'audio')
        .mockImplementationOnce(() => new Promise((resolve) => (answer = () => resolve({ uri: 'x' }))));
      const opening = player.open(story, options);
      return async () => {
        answer();
        await act(() => opening);
        audio.mockRestore();
      };
    };

    it('n’attribue pas à la nouvelle ce qu’on entendait de l’ancienne', async () => {
      const [a, b] = stories as [Story, Story];
      await player.open(a);
      speaker.say({ positionMs: a.durationMs - 5000 });
      const arrive = slowly(b);
      expect(speaker.calls.at(-2)).toBe('pause');
      // Le moteur parle encore de l'ancienne, presque finie, pendant que la nouvelle se charge.
      speaker.say({ positionMs: a.durationMs - 1000 });
      speaker.say({ playing: false, finished: true, positionMs: a.durationMs });
      expect(state()).toMatchObject({ status: 'loading', positionMs: 0 });
      expect(saved(b.id)).toBeUndefined();
      await arrive();
      speaker.say({ positionMs: 2000 });
      expect(state()).toMatchObject({ status: 'playing', positionMs: 2000 });
    });

    it('un curseur déplacé après la fin ne la fait pas reparler par-dessus la suivante', async () => {
      const [a, b] = stories as [Story, Story];
      await player.open(a);
      speaker.say({ playing: false, finished: true, positionMs: a.durationMs });
      let arrived = () => {};
      jest.spyOn(speaker.engine, 'seek').mockImplementationOnce(() => new Promise((resolve) => (arrived = resolve)));
      const seeking = player.seek(10_000);
      const arrive = slowly(b);
      speaker.calls.length = 0;
      arrived();
      await act(() => seeking);
      expect(speaker.calls).not.toContain('play');
      await arrive();
      expect(speaker.calls).toContain('play');
    });

    it('garde l’endroit de celle qu’on quitte', async () => {
      const [a, b] = stories as [Story, Story];
      await player.open(a);
      speaker.say({ positionMs: 7000 });
      await player.open(b);
      expect(saved(a.id)?.positionMs).toBe(7000);
      speaker.say({ positionMs: 6000 });
      player.close();
      expect(saved(b.id)?.positionMs).toBe(6000);
      expect(speaker.calls.at(-1)).toBe('unload');
    });

    it('une pause demandée pendant le chargement est respectée, et un second appui relance', async () => {
      const [story] = stories as [Story];
      const arrive = slowly(story);
      player.toggle();
      expect(state().status).toBe('paused');
      await arrive();
      expect(speaker.calls).not.toContain('play');
      player.toggle();
      expect(speaker.calls.at(-1)).toBe('play');
      speaker.say({ positionMs: 100 });
      expect(state().status).toBe('playing');
    });

    it('fermer pendant le chargement ne lance rien', async () => {
      const [story] = stories as [Story];
      const arrive = slowly(story);
      player.close();
      await arrive();
      expect(state().story).toBeNull();
      expect(speaker.calls.filter((c) => c === 'play' || c.startsWith('load'))).toEqual([]);
    });

    it('un curseur déplacé pendant le chargement est suivi', async () => {
      const [story] = stories as [Story];
      const arrive = slowly(story);
      await player.seek(12_000);
      expect(speaker.calls.some((c) => c.startsWith('seek'))).toBe(false);
      await arrive();
      expect(speaker.calls.slice(-2)).toEqual(['seek 12000', 'play']);
    });
  });

  it('attend le son sans se croire en pause, puis reconnaît une vraie pause', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 3000 });
    speaker.say({ playing: false, buffering: true, positionMs: 3000 });
    expect(state().status).toBe('loading');
    speaker.say({ positionMs: 3200 });
    expect(state().status).toBe('playing');
    // Pause venue d'ailleurs : écran verrouillé, casque débranché, appel.
    speaker.say({ playing: false, positionMs: 3300 });
    expect(state().status).toBe('paused');
  });

  it('se tait à la déconnexion et n’écrit rien sur le mur du visiteur', async () => {
    const [story] = stories as [Story];
    act(() => useSession.setState({ status: 'member', session: { userId: 'moi', email: 'moi@exemple.tn' } }));
    await player.open(story);
    speaker.say({ positionMs: 9000 });
    act(() => useSession.setState({ status: 'guest', session: null }));
    expect(state()).toMatchObject({ story: null, status: 'idle' });
    expect(speaker.calls.at(-1)).toBe('unload');
    expect(useGuestProgress.getState().entries).toEqual([]);
  });

  it('ne fête le carreau que la première fois', async () => {
    const [story] = stories as [Story];
    const finish = () => speaker.say({ playing: false, finished: true, positionMs: story.durationMs });
    await player.open(story);
    speaker.say({ positionMs: 1000 });
    finish();
    expect(useToast.getState().current?.icon).toBe('wall');
    act(() => useToast.setState({ current: null }));
    player.play();
    await act(async () => undefined);
    speaker.say({ positionMs: 1000 });
    finish();
    expect(useToast.getState().current).toBeNull();
  });

  it('enchaîne si on l’a demandé, et s’arrête à la fin si la minuterie le veut', async () => {
    const [a, b, c] = stories as [Story, Story, Story];
    usePreferences.getState().set({ autoNext: true });
    await player.open(a, { queue: [a, b, c] });
    expect(state().queue.map((s) => s.id)).toEqual([b.id, c.id]);
    speaker.say({ playing: false, finished: true, positionMs: a.durationMs });
    await act(async () => undefined);
    expect(state().story?.id).toBe(b.id);
    player.setSleep({ kind: 'end' });
    speaker.say({ positionMs: 1000 });
    speaker.say({ playing: false, finished: true, positionMs: b.durationMs });
    await act(async () => undefined);
    expect(state()).toMatchObject({ status: 'ended', sleep: null });
    expect(state().story?.id).toBe(b.id);
  });

  it('s’éteint à l’heure de la minuterie', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 1000 });
    player.setSleep({ kind: 'at', minutes: 5, at: Date.now() - 1 });
    speaker.say({ positionMs: 2000 });
    expect(state()).toMatchObject({ status: 'paused', sleep: null });
    expect(speaker.calls.at(-1)).toBe('pause');
  });

  it('une minuterie échue pendant une pause ne coupe pas la reprise', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 1000 });
    player.setSleep({ kind: 'at', minutes: 5, at: Date.now() - 1 });
    player.pause();
    player.play();
    speaker.say({ positionMs: 1200 });
    expect(state()).toMatchObject({ status: 'playing', sleep: null });
  });

  it('retient la vitesse d’une histoire à l’autre', async () => {
    const [a, b] = stories as [Story, Story];
    await player.open(a);
    player.setRate(1.5);
    await player.open(b);
    expect(speaker.calls.filter((c) => c.startsWith('rate'))).toEqual(['rate 1', 'rate 1.5', 'rate 1.5']);
  });

  it('un second appui sur la même histoire met en pause', async () => {
    const [story] = stories as [Story];
    playOrToggle(story);
    await act(async () => undefined);
    speaker.say({ positionMs: 500 });
    playOrToggle(story);
    expect(state().status).toBe('paused');
    expect(speaker.calls.filter((c) => c.startsWith('load'))).toHaveLength(1);
  });

  it('ne sort jamais des bornes de l’histoire', async () => {
    const [story] = stories as [Story];
    await player.open(story);
    speaker.say({ positionMs: 3000 });
    await player.skip(-15_000);
    expect(state().positionMs).toBe(0);
    await player.skip(9_999_999);
    expect(state().positionMs).toBe(story.durationMs - 250);
  });
});
