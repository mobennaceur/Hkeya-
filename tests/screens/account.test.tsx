import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react-native';

import { useSession } from '@/features/auth/session';
import { placeById } from '@/features/places/catalogue';
import { usePreferences } from '@/features/preferences/store';
import { LOCALES } from '@/i18n';
import { addDays, today } from '@/lib/days';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { isPersistable, keys, queryClient } from '@/services/query';

import { MEMBER, openApp, outing, reopenApp } from './app';
import { advance, button, clear, eventually, fr, go, header, hold, press, router, signedIn, signedOut, startingWith, switched, tab, toastText, type } from './helpers'; // prettier-ignore

afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

const CACHE = 'hkeya.cache.v2';
const OTHER = { name: 'Karim', email: 'karim@exemple.tn', password: 'couscous1' };
const elJem = placeById('el-jem')!.fr.name;
const save = `${fr.place.save}, ${elJem}`;
const kept = `${fr.place.unsave}, ${elJem}`;

/** Remplit l'écran de connexion ou d'inscription, sans l'envoyer. */
const fill = async ({ name }: { name?: string } = {}) => {
  if (name) await type(fr.auth.name, name);
  await type(fr.auth.email, MEMBER.email);
  await type(fr.auth.password, MEMBER.password);
};
/** Revient jusqu'au premier écran et rend le chemin parcouru. */
const backTrail = async (app: { getPathname: () => string }) => {
  const trail = [app.getPathname()];
  while (router().canGoBack()) {
    await act(async () => router().back());
    await advance(300);
    trail.push(app.getPathname());
  }
  return trail;
};

describe('ouvrir un compte', () => {
  it('la saisie se vérifie champ par champ, puis le carnet et les sorties du visiteur le suivent', async () => {
    const app = await openApp('/notebook', {
      before: async () => {
        await backend.notebook.setSaved('el-jem', true);
        await backend.notebook.saveVisit({ placeId: 'douz', day: today(), note: '' });
        await backend.outings.save(outing());
      },
    });
    await press(button(fr.auth.signUp));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    expect(await screen.findByText(fr.auth.demoNote)).toBeOnTheScreen();
    await press(button(fr.auth.signUp));
    expect(await screen.findAllByText(fr.fields.required)).toHaveLength(3);
    await type(fr.auth.name, 'Leila');
    await type(fr.auth.email, 'leila');
    await type(fr.auth.password, 'court');
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.fields.email)).toBeOnTheScreen();
    expect(await screen.findByText(fr.fields.tooShort(8))).toBeOnTheScreen();
    await type(fr.auth.email, '@exemple.tn');
    await type(fr.auth.password, 'mais');
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.fields.digit)).toBeOnTheScreen();
    await type(fr.auth.password, '7');
    await press(button(fr.auth.signUp));

    await waitFor(() => expect(app.getPathname()).toBe('/notebook'));
    expect(toastText()).toBe(fr.auth.welcome('Leila'));
    expect(await header(fr.notebook.hello('Leila'))).toBeOnTheScreen();
    expect(await tab(`${fr.notebook.saved} 1`)).toBeOnTheScreen();
    expect(await tab(`${fr.notebook.visited} 1`)).toBeOnTheScreen();
    expect(await backend.outings.list()).toHaveLength(1);

    // Une autre personne ouvre un compte sur le même téléphone : son carnet est vide.
    await act(async () => backend.auth.signOut());
    await act(async () => void (await backend.auth.signUp(OTHER)));
    await advance(500);
    expect(await backend.notebook.saved()).toEqual([]);
    expect(await backend.outings.list()).toEqual([]);
  });

  it('un mauvais mot de passe s’explique, une adresse déjà prise aussi', async () => {
    const app = await openApp('/notebook', { member: true });
    await signedIn();
    await act(async () => backend.auth.signOut());
    // Quelqu'un s'est déjà connecté ici : la connexion se propose en premier.
    await press(button(fr.auth.signIn));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-in'));
    await type(fr.auth.email, MEMBER.email);
    await type(fr.auth.password, 'mauvais1');
    await press(button(fr.auth.signIn));
    await waitFor(() => expect(toastText()).toBe(fr.errors.credentials));
    await press(button(fr.auth.signUp));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    await waitFor(() => expect(toastText()).toBe(fr.errors.emailTaken));
  });

  it('mot de passe oublié : la démonstration dit qu’aucun message ne part, et laisse en choisir un autre', async () => {
    const app = await openApp('/notebook', { member: true });
    await signedIn();
    await act(async () => backend.auth.signOut());
    await press(button(fr.auth.signIn));
    await press(button(fr.auth.forgot));
    expect(await screen.findByText(fr.auth.resetDemo)).toBeOnTheScreen();
    expect(screen.queryByText(fr.auth.resetText)).toBeNull();
    await type(fr.auth.email, MEMBER.email);
    await press(button(fr.auth.newPassword));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/new-password'));
    await type(fr.auth.newPassword, 'lablabi22');
    await press(button(fr.auth.newPasswordSave));
    await waitFor(() => expect(app.getPathname()).toBe('/notebook'));
    // Retour ne ramène pas à la connexion.
    expect((await backTrail(app)).filter((path) => path.startsWith('/auth'))).toEqual([]);
    await act(async () => backend.auth.signOut());
    await act(async () => backend.auth.signIn({ ...MEMBER, password: 'lablabi22' }));
    await signedIn();
  });

  it('le lien reçu par e-mail confirme le compte et ramène là d’où l’on vient ; un lien périmé s’explique', async () => {
    const app = await openApp('/notebook');
    const signUp = jest.spyOn(backend.auth, 'signUp').mockResolvedValue('confirmEmail');
    await press(button(fr.auth.signUp));
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.auth.confirmTitle)).toBeOnTheScreen();
    expect(await screen.findByText(fr.auth.confirmText(MEMBER.email))).toBeOnTheScreen();
    signUp.mockRestore();
    const accept = jest.spyOn(backend.auth, 'acceptLink').mockImplementation(async () => {
      await backend.auth.signUp(MEMBER);
      return 'confirmed';
    });
    await go('/auth/callback?code=abc');
    await signedIn();
    await waitFor(() => expect(app.getPathname()).toBe('/notebook'));
    expect(toastText()).toBe(fr.auth.confirmed);

    accept.mockRejectedValue(new AppError('linkExpired'));
    await go('/auth/callback?code=vieux');
    expect(await screen.findByText(fr.auth.linkExpired)).toBeOnTheScreen();
    await press(button(fr.auth.resetTitle));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/forgot'));
  });

  it('une réponse qui arrive après le départ de la personne ne ferme pas l’écran ouvert depuis', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await act(async () => backend.auth.signOut());
    const server = hold(backend.auth, 'signIn');
    await go('/auth/sign-in');
    await fill();
    await press(button(fr.auth.signIn));
    await press(button(fr.actions.close));
    await go('/place/el-jem');
    await server.accept();
    await signedIn();
    await advance(1000);
    expect(app.getPathname()).toBe('/place/el-jem');
  });
});

describe('se déconnecter', () => {
  it('ne laisse rien de personnel, ni en mémoire, ni sur l’appareil', async () => {
    await openApp('/outings', {
      member: true,
      before: () => backend.outings.save(outing({ title: 'Demande en mariage' })),
    });
    expect(await button(startingWith('Demande en mariage'))).toBeOnTheScreen();
    await go('/settings');
    // Le cache s'écrit sur l'appareil avec deux secondes de retard.
    await advance(3000);
    expect(await AsyncStorage.getItem(CACHE)).toContain('Demande en mariage');
    await act(async () => usePreferences.getState().markSeen(['eve:1']));

    await press(button(fr.settings.signOut));
    await signedOut();
    const known = JSON.stringify(queryClient.getQueryCache().getAll().map((q) => q.state.data)); // prettier-ignore
    expect(known).not.toContain('Demande en mariage');
    // Tout de suite : l'application peut être fermée avant la prochaine écriture du cache.
    expect((await AsyncStorage.getItem(CACHE)) ?? '').not.toContain('Demande en mariage');
    await advance(3000);
    expect((await AsyncStorage.getItem(CACHE)) ?? '').not.toContain('Demande en mariage');
    expect(usePreferences.getState().seen).toEqual([]);
  });

  it('ni l’adresse ni le mot de passe ne restent en mémoire une fois l’écran fermé', async () => {
    const app = await openApp('/notebook');
    await press(button(fr.auth.signUp));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await fill(MEMBER);
    await press(button(fr.auth.signUp));
    await signedIn();
    await advance(1000);
    const memory = JSON.stringify(queryClient.getMutationCache().getAll().map((m) => m.state.variables ?? null)); // prettier-ignore
    expect(memory).not.toContain(MEMBER.password);
    expect(memory).not.toContain(MEMBER.email);
  });

  it('un « Garder » refusé après le départ ne réécrit pas la liste du compte', async () => {
    await openApp('/', { member: true, before: () => backend.notebook.setSaved('douz', true) });
    await signedIn();
    await go('/place/el-jem');
    await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual(['douz']));
    const server = hold(backend.notebook, 'setSaved');
    await press(button(save));
    await go('/settings');
    await press(button(fr.settings.signOut));
    await signedOut();
    await server.refuse(new AppError('network'));
    await advance(5000);
    expect(queryClient.getQueryData(keys.saved) ?? []).toEqual([]);
    expect((await AsyncStorage.getItem(CACHE)) ?? '').not.toContain('douz');
  });

  it('une session illisible vaut une session absente', async () => {
    jest.spyOn(backend.auth, 'session').mockRejectedValue(new Error('trousseau verrouillé'));
    await openApp('/notebook');
    expect(await screen.findByText(fr.notebook.keepTitle)).toBeOnTheScreen();
  });

  it('l’adresse ne touche jamais le disque', async () => {
    await openApp('/notebook', { member: true });
    await header(fr.notebook.hello(MEMBER.name));
    await advance(3000);
    const everything = (await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()))
      .filter(([key]) => key !== 'hkeya.local.v2')
      .flat()
      .join(' ');
    expect(everything).toContain(CACHE);
    expect(everything).not.toContain(MEMBER.email);
    expect([keys.profile, keys.server, ['auth', 'link', 'x']].filter(isPersistable)).toEqual([]);
    expect([keys.saved, keys.visits, keys.outings].every(isPersistable)).toBe(true);
  });
});

describe('sans réseau', () => {
  it('« Garder » refusé revient en arrière et s’explique', async () => {
    await openApp('/place/el-jem');
    await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual([]));
    // La coupure vaut aussi pour la relecture : rien d'autre que le retour en arrière ne corrigera l'écran.
    jest.spyOn(backend.notebook, 'saved').mockRejectedValue(new AppError('network'));
    jest.spyOn(backend.notebook, 'setSaved').mockRejectedValue(new AppError('network'));
    await press(button(save));
    await waitFor(() => expect(toastText()).toBe(fr.errors.network));
    expect(await button(save)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: kept })).toBeNull();
  });

  it('les sorties déjà reçues restent à l’écran ; jamais reçues, on peut réessayer', async () => {
    const list = jest.spyOn(backend.outings, 'list').mockRejectedValue(new AppError('network'));
    await openApp('/outings', { before: () => backend.outings.save(outing()) });
    await advance(8000);
    expect(await screen.findByText(fr.errors.network)).toBeOnTheScreen();
    list.mockRestore();
    await press(button(fr.actions.retry));
    expect(await button(startingWith(placeById('zaghouan')!.fr.name))).toBeOnTheScreen();
    jest.spyOn(backend.outings, 'list').mockRejectedValue(new AppError('network'));
    await act(async () => void queryClient.invalidateQueries());
    await advance(8000);
    expect(await button(startingWith(placeById('zaghouan')!.fr.name))).toBeOnTheScreen();
    expect(screen.queryByText(fr.errors.title)).toBeNull();
  });

  it('la coupure simulée des réglages touche toute l’application, puis se lève', async () => {
    await openApp('/settings');
    await press(switched(startingWith(fr.settings.simulateOffline)));
    expect(onlineManager.isOnline()).toBe(false);
    await go('/place/el-jem');
    await press(button(save));
    await waitFor(() => expect(toastText()).toBe(fr.errors.network));
    await press(button(fr.actions.back));
    await press(switched(startingWith(fr.settings.simulateOffline)));
    expect(onlineManager.isOnline()).toBe(true);
    await go('/place/el-jem');
    await press(button(save));
    await eventually(async () => expect(await backend.notebook.saved()).toEqual(['el-jem']));
  });
});

describe('réglages d’une sortie', () => {
  it('trois appuis ne font qu’un envoi, et quitter l’écran n’en perd aucun', async () => {
    await openApp('/outings', { before: () => backend.outings.save(outing()) });
    const send = jest.spyOn(backend.outings, 'save');
    await press(button(startingWith(placeById('zaghouan')!.fr.name)));
    await press(button(/changer$/i));
    for (let i = 0; i < 3; i++) await press(button(fr.outing.later));
    await press(button(fr.actions.close));
    await press(button(fr.actions.back));
    await advance(1500);
    expect(send).toHaveBeenCalledTimes(1);
    expect(await backend.outings.list()).toMatchObject([{ startsAt: '10:30', day: addDays(today(), 1) }]);
  });

  it('une réponse partie avant un geste ne l’efface pas, et le geste suivant s’y ajoute', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing()) });
    await header(startingWith(placeById('zaghouan')!.fr.name));
    const send = jest.spyOn(backend.outings, 'save');
    const list = hold(backend.outings, 'list');
    await act(async () => void queryClient.invalidateQueries({ queryKey: keys.outings }));
    await type(fr.outing.addPerson, 'Youssef');
    await press(button(fr.actions.add));
    // La liste demandée avant ce geste arrive après lui : elle ne connaît pas Youssef.
    await act(async () => list.waiting.shift()!.accept());
    await press(button(fr.outing.packIdeas[0]!));
    await advance(1000);
    expect(send.mock.lastCall![0]).toMatchObject({ people: ['Youssef'], pack: [{ text: fr.outing.packIdeas[0] }] });
  });

  it('une réponse arrivée pendant l’envoi ne ramène pas l’ancienne version', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing()) });
    await header(startingWith(placeById('zaghouan')!.fr.name));
    const send = hold(backend.outings, 'save');
    await type(fr.outing.addPerson, 'Youssef');
    await press(button(fr.actions.add));
    await advance(600);
    expect(send.waiting).toHaveLength(1);
    // Le téléphone retrouve le réseau et relit tout, alors que l'envoi n'est pas arrivé.
    await act(async () => void queryClient.invalidateQueries({ queryKey: keys.outings }));
    await advance(100);
    await press(button(fr.outing.packIdeas[0]!));
    await advance(600);
    await send.accept();
    await send.accept();
    expect(await backend.outings.list()).toMatchObject([
      { people: ['Youssef'], pack: [{ text: fr.outing.packIdeas[0] }] },
    ]);
  });

  it('fermée puis rouverte aussitôt, l’application montre le dernier réglage, pas sa copie d’avant', async () => {
    const url = `/outing/${outing().id}`;
    await openApp(url, { before: () => backend.outings.save(outing()) });
    await header(startingWith(placeById('zaghouan')!.fr.name));
    await advance(3000);
    const copy = (await AsyncStorage.getItem(CACHE))!;
    expect(copy).toContain(outing().id);
    await type(fr.outing.addPerson, 'Youssef');
    await press(button(fr.actions.add));
    await advance(700);
    // La copie s'écrit avec un temps de retard : la fermeture l'a devancée.
    await reopenApp(url, () => AsyncStorage.setItem(CACHE, copy));
    expect(await screen.findByText('Youssef')).toBeOnTheScreen();
  });

  /** Change le nom de la sortie, de « Avant » à « Après ». */
  const rename = async () => {
    await press(button(startingWith('Avant')));
    await clear(fr.outing.name);
    await type(fr.outing.name, 'Après');
    await press(button(fr.actions.save));
    expect(await header('Après')).toBeOnTheScreen();
    await advance(1000);
  };

  it('un réglage refusé par la source revient à ce qu’elle connaît', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing({ title: 'Avant' })) });
    jest.spyOn(backend.outings, 'save').mockRejectedValue(new AppError('tooMany'));
    await rename();
    expect(toastText()).toBe(fr.errors.tooMany);
    expect(await header('Avant')).toBeOnTheScreen();
  });

  it('sans réseau, un réglage reste à l’écran et part au retour du réseau', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing({ title: 'Avant' })) });
    await header('Avant');
    await act(async () => backend.demo!.setOffline(true));
    await act(async () => onlineManager.setOnline(false));
    await rename();
    expect(toastText()).toBe(fr.errors.outingWaits);
    expect(await header('Après')).toBeOnTheScreen();
    await act(async () => backend.demo!.setOffline(false));
    expect(await backend.outings.list()).toMatchObject([{ title: 'Avant' }]);
    await act(async () => onlineManager.setOnline(true));
    await eventually(async () => expect(await backend.outings.list()).toMatchObject([{ title: 'Après' }]));
    expect(await header('Après')).toBeOnTheScreen();
  });

  it('ce qui attendait le réseau ne suit pas la personne suivante', async () => {
    await openApp(`/outing/${outing().id}`, {
      member: true,
      before: () => backend.outings.save(outing({ title: 'Avant' })),
    });
    await signedIn();
    jest.spyOn(backend.outings, 'save').mockRejectedValue(new AppError('network'));
    await rename();
    await go('/settings');
    await press(button(fr.settings.signOut));
    await signedOut();
    await act(async () => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await advance(1000);
    expect(queryClient.getQueryData(keys.outings) ?? []).toEqual([]);
    expect(await backend.outings.list()).toEqual([]);
  });
});

describe('réglages du compte', () => {
  it('changer de prénom ; quitter sans enregistrer demande confirmation', async () => {
    const app = await openApp('/settings', { member: true });
    await signedIn();
    await press(button(startingWith(fr.settings.profile)));
    await waitFor(() => expect(app.getPathname()).toBe('/settings/profile'));
    await clear(fr.auth.name);
    await type(fr.auth.name, 'Leïla');
    await press(button(fr.actions.close));
    expect(await screen.findByText(fr.form.leaveTitle)).toBeOnTheScreen();
    await press(button(fr.form.stay));
    await press(button(fr.actions.save));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    await eventually(async () => expect((await backend.people.me())?.name).toBe('Leïla'));
  });

  it('supprimer son compte : un mot à écrire, puis plus rien', async () => {
    await openApp('/settings', { member: true, before: () => backend.outings.save(outing()) });
    await signedIn();
    await press(button(fr.settings.deleteAccount));
    expect(await button(fr.settings.deleteConfirm)).toBeDisabled();
    await type(fr.settings.deleteType(fr.settings.deleteWord), 'supprimer');
    await press(button(fr.settings.deleteConfirm));
    await signedOut();
    expect(toastText()).toBe(fr.settings.deleted);
    await expect(backend.auth.signIn(MEMBER)).rejects.toMatchObject({ code: 'credentials' });
    expect(await backend.outings.list()).toEqual([]);
  });

  it('en derja, le mot s’accepte avec ou sans signe de redoublement, et ne reste pas après fermeture', async () => {
    const { messages: tn } = LOCALES.tn;
    await openApp('/settings', { member: true, locale: 'tn' });
    await signedIn();
    await press(button(tn.settings.deleteAccount));
    await type(tn.settings.deleteType(tn.settings.deleteWord), tn.settings.deleteWord.replace(/[\u064B-\u0652]/g, ''));
    expect(await button(tn.settings.deleteConfirm)).toBeEnabled();
    await press(button(tn.actions.cancel));
    await advance(500);
    await press(button(tn.settings.deleteAccount));
    expect(await button(tn.settings.deleteConfirm)).toBeDisabled();
  });

  it('tout effacer remet l’appareil à la première ouverture, dans la même langue', async () => {
    const app = await openApp('/settings', {
      locale: 'tn',
      before: () => backend.notebook.setSaved('douz', true),
    });
    const { messages: tn } = LOCALES.tn;
    await press(button(tn.settings.startOver));
    const both = await screen.findAllByRole('button', { name: tn.settings.startOver });
    await press(Promise.resolve(both.at(-1)!));
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    expect(await backend.notebook.saved()).toEqual([]);
    expect(usePreferences.getState()).toMatchObject({ locale: 'tn', onboarded: false, from: 'tunis' });
    expect(useSession.getState().status).toBe('guest');
  });
});
