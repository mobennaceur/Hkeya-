import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Share } from 'react-native';

import { usePlayer } from '@/features/player/store';
import { usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import { questionAt, weekOf } from '@/features/stories/question';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { queryClient } from '@/services/query';

import { mockAudioEngine, openApp, speaker } from './app';
import { button, draft, eventually, fr, go, press, publish, radio, signedIn, startingWith } from './helpers';

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

const { audioEngine: engine } = mockAudioEngine;
const state = () => usePlayer.getState();

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

/** Ouvre le lecteur sur « La peau de bœuf », à trente secondes. */
async function listen() {
  const app = await openApp('/story/demo-elyssa');
  await press(button(fr.story.play));
  await act(async () => speaker.say({ positionMs: 30_000 }));
  await go('/player');
  await button(fr.player.back15);
  return app;
}

describe('commandes du lecteur', () => {
  it('recule et avance de quinze secondes', async () => {
    await listen();
    await press(button(fr.player.back15));
    expect(engine.seek).toHaveBeenLastCalledWith(15_000);
    await press(button(fr.player.forward15));
    expect(engine.seek).toHaveBeenLastCalledWith(30_000);
  });

  it('le curseur suit le doigt, et les gestes d’un lecteur d’écran', async () => {
    await listen();
    const { durationMs } = state().story!;
    const slider = await screen.findByLabelText(fr.player.position);
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(engine.seek).toHaveBeenLastCalledWith(35_000);
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(engine.seek).toHaveBeenLastCalledWith(30_000);

    await fireEvent(slider, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 40 } } });
    const at = (pageX: number) => ({ nativeEvent: { pageX } });
    await fireEvent(slider, 'responderGrant', at(20));
    await fireEvent(slider, 'responderMove', at(50));
    await fireEvent(slider, 'responderRelease', at(50));
    expect(engine.seek).toHaveBeenLastCalledWith(durationMs / 4);

    // Une alerte du téléphone interrompt le geste : la lecture reste où elle était.
    engine.seek.mockClear();
    await fireEvent(slider, 'responderGrant', at(100));
    await fireEvent(slider, 'responderTerminate', at(150));
    expect(engine.seek).not.toHaveBeenCalled();
    expect(state().positionMs).toBe(durationMs / 4);
  });

  it('la minuterie compte en minutes, et le bouton dit qu’elle est active', async () => {
    await listen();
    await press(button(fr.player.sleep));
    await press(radio(fr.player.sleepMinutes(15)));
    const { sleep } = state();
    expect(sleep).toMatchObject({ kind: 'at', minutes: 15 });
    expect((sleep as { at: number }).at - Date.now()).toBeGreaterThan(14.9 * 60_000);
    expect((sleep as { at: number }).at - Date.now()).toBeLessThanOrEqual(15 * 60_000);
    expect(await button(fr.player.sleepOn(fr.player.sleepMinutes(15)))).toBeOnTheScreen();
  });

  it('sans réseau, le lecteur nomme la cause et propose de recommencer', async () => {
    await openApp('/story/demo-elyssa');
    const audio = jest.spyOn(backend.stories, 'audio').mockRejectedValueOnce(new AppError('network'));
    await press(button(fr.story.play));
    await go('/player');
    expect(await screen.findByText(fr.errors.network)).toBeOnTheScreen();
    audio.mockRestore();
    await press(button(fr.actions.retry));
    expect(engine.play).toHaveBeenCalled();
  });

  it('à la fin : remercier, garder, ou passer à la suivante', async () => {
    const app = await listen();
    const next = state().queue[0]!;
    const { durationMs } = state().story!;
    await act(async () => speaker.say({ playing: false, finished: true, positionMs: durationMs }));
    expect(await screen.findByRole('header', { name: fr.player.ended })).toBeOnTheScreen();
    expect((await screen.findAllByRole('button', { name: fr.story.thank })).length).toBeGreaterThan(0);
    await press(button(startingWith(`${fr.player.listenNext}, ${next.title}`)));
    await waitFor(() => expect(state().story?.id).toBe(next.id));

    await act(async () => speaker.say({ positionMs: 500 }));
    await act(async () => speaker.say({ playing: false, finished: true, positionMs: next.durationMs }));
    await press(button(fr.player.details));
    await waitFor(() => expect(app.getPathname()).toBe(`/story/${next.id}`));
  });

  it('partager envoie le titre et le nom, jamais une adresse qui n’existe pas', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await openApp('/story/demo-elyssa');
    await press(button(fr.story.share));
    const message = JSON.stringify(share.mock.calls[0]);
    expect(message).toContain('La peau de bœuf');
    expect(message).not.toMatch(/https?:/);
  });
});

describe('une application restée ouverte', () => {
  const listeners = new Set<(state: AppStateStatus) => void>();
  beforeEach(() => {
    listeners.clear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.add(listener as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(listener as (state: AppStateStatus) => void) } as never;
    });
  });
  /** Le téléphone se rallume plus tard. */
  const wake = async (at: Date) => {
    jest.setSystemTime(at);
    await act(async () => [...listeners].forEach((listen) => listen('active')));
  };

  it('une histoire, une notification et un brouillon vieillissent à l’écran', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 28, 10, 0) });
    await openApp('/', { member: true });
    await signedIn();
    const story = await publish({ title: 'Toute neuve' });
    await draft({ title: 'À moitié racontée' });
    await act(async () => useDrafts.getState().patch('prise-1', { place: 'Sousse' }));

    await go(`/story/${story.id}`);
    expect(await screen.findByText(fr.time.now)).toBeOnTheScreen();
    await wake(new Date(2026, 11, 29, 10, 30));
    expect(await screen.findByText(fr.time.yesterday)).toBeOnTheScreen();

    await go('/publish/prise-1');
    expect(await screen.findByText(fr.publish.restored(fr.time.yesterday))).toBeOnTheScreen();
    await wake(new Date(2026, 11, 28, 14, 30));
    expect(await screen.findByText(fr.publish.restored(fr.time.hours(4)))).toBeOnTheScreen();

    await go('/notifications');
    expect((await screen.findAllByText(fr.time.hours(4))).length).toBeGreaterThan(0);
    await wake(new Date(2026, 11, 29, 14, 0));
    expect(screen.queryByText(fr.time.hours(4))).toBeNull();
  });

  it('change d’histoire du jour, de question et de salutation quand le jour change', async () => {
    // Un dimanche soir.
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 21, 0) });
    await openApp('/');
    expect(await screen.findByText(fr.home.tonight)).toBeOnTheScreen();
    expect(await screen.findByText(startingWith(fr.home.evening))).toBeOnTheScreen();
    const sunday = questionAt(fr, weekOf());
    expect(await screen.findByText(sunday)).toBeOnTheScreen();

    // Le lendemain matin, un lundi.
    const ofTheDay = jest.spyOn(backend.stories, 'ofTheDay');
    await wake(new Date(2026, 11, 28, 10, 0));
    expect(await screen.findByText(fr.home.today)).toBeOnTheScreen();
    expect(await screen.findByText(startingWith(fr.home.morning))).toBeOnTheScreen();
    expect(questionAt(fr, weekOf())).not.toBe(sunday);
    expect(await screen.findByText(questionAt(fr, weekOf()))).toBeOnTheScreen();
    expect(ofTheDay).toHaveBeenCalledWith('2026-12-28', 'fr');
  });
});

describe('paramètres', () => {
  it('apparence et taille du texte s’appliquent tout de suite', async () => {
    await openApp('/settings');
    await press(button(startingWith(fr.settings.appearance)));
    await press(radio(fr.settings.night));
    expect(usePreferences.getState().appearance).toBe('night');
    const title = () => screen.getByRole('header', { name: fr.settings.title });
    const sizeOf = () => ([title().props.style].flat(9) as { fontSize?: number }[]).find((s) => s?.fontSize)!.fontSize!;
    const before = sizeOf();
    await press(button(startingWith(fr.settings.textSize)));
    await press(radio(fr.settings.textLarger));
    expect(sizeOf()).toBeCloseTo(before * 1.3);
  });

  it('au moins une langue reste affichée', async () => {
    await openApp('/settings');
    for (const lang of [fr.langs.tn, fr.langs.ar, fr.langs.fr]) {
      await press(screen.findByRole('checkbox', { name: lang }));
    }
    expect(usePreferences.getState().listenLangs).toEqual(['fr']);
  });

  it('simuler une coupure : l’accueil garde ses histoires et dit pourquoi elles n’avancent plus', async () => {
    await openApp('/');
    await screen.findByRole('header', { name: fr.home.latest });
    await go('/settings');
    await fireEvent(await screen.findByLabelText(fr.settings.simulateOffline), 'valueChange', true);
    await go('/');
    expect(await screen.findByText(fr.errors.offlineBanner, {}, { timeout: 8000 })).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: fr.home.latest })).toBeOnTheScreen();
  });

  it('remettre la démonstration à zéro efface tout et rouvre la présentation', async () => {
    const app = await openApp('/settings', { member: true });
    await draft({ title: 'À moitié racontée' });
    await press(button(fr.settings.resetDemo));
    await press(screen.findAllByRole('button', { name: fr.settings.resetDemo }).then((all) => all.at(-1)!));
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    await eventually(async () => expect(await backend.auth.session()).toBeNull());
    expect(state().story).toBeNull();
    expect(useDrafts.getState().drafts).toEqual([]);
  });
});
