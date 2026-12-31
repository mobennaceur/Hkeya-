import AsyncStorage from '@react-native-async-storage/async-storage';

import { newId } from '@/lib/id';
import { createDemoBackend } from '@/services/demo';
import { LOCAL_KEY } from '@/services/local/store';

import { describeBackend, outingOf } from './contract';

describeBackend('démonstration', async () => createDemoBackend());

describe('particularités de la démonstration', () => {
  beforeEach(() => AsyncStorage.clear());

  it('retrouve le compte, le carnet et les sorties après une fermeture', async () => {
    const before = createDemoBackend();
    await before.auth.signUp({ name: 'Ben', email: 'BEN@exemple.tn ', password: 'couscous1' });
    await before.outings.save(outingOf());
    const after = createDemoBackend();
    expect((await after.auth.session())?.email).toBe('ben@exemple.tn');
    expect(await after.outings.list()).toHaveLength(1);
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

  it('sans adresse connue, « mot de passe oublié » n’ouvre aucun compte', async () => {
    const backend = createDemoBackend();
    await backend.auth.signUp({ name: 'Ben', email: 'ben@exemple.tn', password: 'couscous1' });
    await backend.auth.signOut();
    await backend.auth.requestPasswordReset('autre@exemple.tn');
    await expect(backend.auth.setPassword('lablabi22')).rejects.toMatchObject({ code: 'linkExpired' });
  });

  it('simule une coupure réseau, et rien ne se perd', async () => {
    const backend = createDemoBackend();
    await backend.notebook.setSaved('douz', true);
    backend.demo!.setOffline(true);
    await expect(backend.outings.list()).rejects.toMatchObject({ code: 'network' });
    await expect(backend.notebook.setSaved('djerba', true)).rejects.toMatchObject({ code: 'network' });
    backend.demo!.setOffline(false);
    expect(await backend.notebook.saved()).toEqual(['douz']);
  });

  it('repart à neuf si ce qu’elle relit est illisible, sans bloquer l’ouverture', async () => {
    await AsyncStorage.setItem(LOCAL_KEY, '{abîmé');
    expect(await createDemoBackend().outings.list()).toEqual([]);
  });

  it('jette ce qu’une version antérieure avait laissé sur l’appareil', async () => {
    await AsyncStorage.setItem('hkeya.demo.v1', '{}');
    await createDemoBackend().outings.list();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('refuse la deux cent unième sortie', async () => {
    const backend = createDemoBackend();
    for (let i = 0; i < 200; i++) await backend.outings.save(outingOf({ id: newId() }));
    await expect(backend.outings.save(outingOf())).rejects.toMatchObject({ code: 'tooMany' });
  });
});
