import AsyncStorage from '@react-native-async-storage/async-storage';

import { createDemoBackend } from '@/services/demo';
import { SAMPLE_AUDIO } from '@/services/demo/samples';
import { recordings } from '@/services/recordings';

import { describeBackend } from './contract';

describeBackend('démonstration', async () => createDemoBackend(), {
  async age() {
    // La démonstration lit l'heure de l'appareil : on l'avance de deux jours.
    const real = Date.now;
    jest.spyOn(Date, 'now').mockImplementation(() => real() + 2 * 86_400_000);
  },
});
afterAll(() => jest.restoreAllMocks());

describe('particularités de la démonstration', () => {
  beforeEach(() => AsyncStorage.clear());

  it('propose douze histoires d’exemple, toutes signalées comme telles et toutes audibles', async () => {
    const backend = createDemoBackend();
    const { items, next } = await backend.stories.list({});
    expect(items).toHaveLength(12);
    expect(next).toBeNull();
    for (const story of items) {
      expect(story.isSample).toBe(true);
      expect(story.thanksCount).toBe(0);
      expect(await backend.stories.audio(story)).toBe(SAMPLE_AUDIO[story.id]);
      expect(story.segments!.at(-1)!.e).toBeLessThanOrEqual(story.durationMs + 50);
    }
  });

  it('change d’histoire du jour d’un jour à l’autre', async () => {
    const backend = createDemoBackend();
    const days = Array.from({ length: 20 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const picks = await Promise.all(days.map(async (day) => (await backend.stories.ofTheDay(day, 'fr'))!.id));
    expect(new Set(picks).size).toBeGreaterThanOrEqual(3);
  });

  it('supprimer son compte efface la voix de ses histoires', async () => {
    const backend = createDemoBackend();
    await backend.auth.signUp({ name: 'Ben', email: 'ben@exemple.tn', password: 'couscous1' });
    const recording = await recordings.keep('file:///prise.m4a', 'voix-de-ben');
    await backend.stories.publish({
      recording, durationMs: 9000, title: 'Ma voix', summary: '', lang: 'fr', theme: 'houma', region: null, place: '', visibility: 'private',
    }); // prettier-ignore
    expect(await recordings.uri(recording)).toEqual(expect.any(String));
    await backend.auth.deleteAccount();
    await expect(recordings.uri(recording)).rejects.toThrow();
  });

  it('retrouve le compte et les histoires après une fermeture', async () => {
    const before = createDemoBackend();
    await before.auth.signUp({ name: 'Ben', email: 'BEN@exemple.tn ', password: 'couscous1' });
    const after = createDemoBackend();
    expect((await after.auth.session())?.email).toBe('ben@exemple.tn');
  });

  it('ne garde jamais le mot de passe en clair', async () => {
    const backend = createDemoBackend();
    await backend.auth.signUp({ name: 'Ben', email: 'ben@exemple.tn', password: 'couscous1' });
    const everything = (await AsyncStorage.multiGet(await AsyncStorage.getAllKeys())).flat().join(' ');
    expect(everything).toContain('ben@exemple.tn');
    expect(everything).not.toContain('couscous1');
  });

  it('dit qu’aucun e-mail ne part et laisse choisir un nouveau mot de passe', async () => {
    const backend = createDemoBackend();
    await backend.auth.signUp({ name: 'Ben', email: 'ben@exemple.tn', password: 'couscous1' });
    await backend.auth.signOut();
    expect(await backend.auth.requestPasswordReset('ben@exemple.tn')).toBe('demo');
    await backend.auth.setPassword('lablabi22');
    expect((await backend.auth.session())?.email).toBe('ben@exemple.tn');
  });

  it('simule une coupure réseau, puis se remet à zéro', async () => {
    const backend = createDemoBackend();
    backend.demo!.setOffline(true);
    await expect(backend.stories.list({})).rejects.toMatchObject({ code: 'network' });
    backend.demo!.setOffline(false);
    await backend.auth.signUp({ name: 'Ben', email: 'ben@exemple.tn', password: 'couscous1' });
    await backend.demo!.reset();
    expect(await backend.auth.session()).toBeNull();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
});
