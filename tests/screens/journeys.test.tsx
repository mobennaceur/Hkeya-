import { act, screen, waitFor } from '@testing-library/react-native';
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import * as Location from 'expo-location';
import { Linking, Share } from 'react-native';

import { useBrowse } from '@/features/map/store';
import { planOf } from '@/features/outings/plan';
import { placeById, placesIn } from '@/features/places/catalogue';
import { usePreferences } from '@/features/preferences/store';
import { LOCALES } from '@/i18n';
import { addDays, nextSaturday, today } from '@/lib/days';
import { REGIONS } from '@/lib/domain';
import { backend } from '@/services';
import { queryClient } from '@/services/query';

import { openApp, outing } from './app';
import { advance, button, checkbox, clear, eventually, fr, go, header, press, radio, startingWith, switched, tab, toastText, type } from './helpers'; // prettier-ignore

beforeEach(() => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
});
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

const named = (id: string) => placeById(id)!.fr.name;
const only = async () => (await backend.outings.list())[0]!;

describe('première ouverture', () => {
  it('choisir sa langue, dire d’où l’on part et ce qu’on aime, puis voir des idées', async () => {
    const app = await openApp('/', { firstTime: true });
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    await press(radio(LOCALES.tn.label));
    expect(await button(LOCALES.tn.messages.onboarding.start)).toBeOnTheScreen();
    await press(radio(LOCALES.fr.label));
    await press(button(fr.onboarding.start));

    // Position refusée : l'écran le dit, et la liste reste là.
    await press(button(fr.start.useHere));
    expect(await screen.findByText(fr.start.denied)).toBeOnTheScreen();
    await type(fr.start.search, 'sous');
    expect(await radio(fr.regions.sousse)).not.toBeChecked();
    await press(radio(fr.regions.sousse));
    await press(button(fr.actions.continue));
    await press(checkbox(fr.kinds.desert));
    expect(await checkbox(fr.kinds.desert)).toBeChecked();
    await press(button(fr.onboarding.done));

    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(usePreferences.getState()).toMatchObject({ onboarded: true, from: 'sousse', tastes: ['desert'] });
    expect(await header(fr.home.title)).toBeOnTheScreen();
    expect(await header(fr.home.liked)).toBeOnTheScreen();
    expect(await screen.findByText(new RegExp(`depuis ${fr.regions.sousse}`))).toBeOnTheScreen();
  });

  it('la position du téléphone sert de départ, et rien ne se passe si elle est loin du pays', async () => {
    const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
    const position = Location.getCurrentPositionAsync as jest.Mock;
    permission.mockResolvedValue({ granted: true });
    position.mockResolvedValue({ coords: { latitude: 48.86, longitude: 2.35 } });
    await openApp('/');
    await press(button(new RegExp(`depuis ${fr.regions.tunis}`)));
    await press(button(fr.start.useHere));
    expect(await screen.findByText(fr.start.abroad)).toBeOnTheScreen();
    position.mockResolvedValue({ coords: { latitude: 33.81, longitude: 10.86 } });
    await press(button(fr.start.useHere));
    await waitFor(() => expect(usePreferences.getState()).toMatchObject({ from: 'medenine', here: { lat: 33.81 } }));
    expect(await screen.findByText(new RegExp(`depuis ${fr.start.here}`))).toBeOnTheScreen();
    permission.mockResolvedValue({ granted: false });
  });

  it('un lien vers un lieu s’ouvre sans passer par la présentation, un lien mort s’explique', async () => {
    const app = await openApp('/place/el-jem', { firstTime: true });
    expect(await header(named('el-jem'))).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/place/el-jem');
    await go('/place/atlantide');
    expect(await screen.findByText(fr.errors.notFound)).toBeOnTheScreen();
    await press(button(fr.errors.goHome));
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
  });
});

describe('trouver un lieu', () => {
  it('de l’accueil à la liste, chercher, ne rien trouver, effacer, filtrer', async () => {
    const app = await openApp('/');
    await press(button(startingWith(fr.kinds.desert)));
    await waitFor(() => expect(app.getPathname()).toBe('/map'));
    expect(await button(startingWith(named('douz')))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: startingWith(named('el-jem')) })).toBeNull();

    await type(fr.map.search, 'jem');
    await advance(200);
    expect(await screen.findByText(fr.map.emptyTitle)).toBeOnTheScreen();
    await press(button(fr.map.reset));
    await advance(200);
    expect(await screen.findByText(fr.facts.places(31))).toBeOnTheScreen();

    await press(button(fr.map.filters));
    await press(checkbox(fr.kinds.nature));
    await press(radio('2 h'));
    await press(switched(fr.map.kids));
    const count = Number(/\d+/.exec((await button(/^Voir \d+ lieux?$/)).props.accessibilityLabel)![0]);
    expect(count).toBeGreaterThan(0);
    await press(button(fr.map.show(count)));
    expect(await screen.findByText(fr.facts.places(count))).toBeOnTheScreen();
    expect(await button(fr.map.filtersOn(3))).toBeOnTheScreen();
  });

  it('toucher un repère montre le lieu, puis sa page', async () => {
    const app = await openApp('/map');
    await act(async () => useBrowse.setState({ picked: 'djerba' }));
    await press(button(startingWith(`${named('djerba')}, ${placeById('djerba')!.fr.hook}`)));
    await waitFor(() => expect(app.getPathname()).toBe('/place/djerba'));
  });

  it('garder un lieu, le retrouver au carnet, ne plus le garder', async () => {
    const app = await openApp('/place/el-jem');
    await press(button(`${fr.place.save}, ${named('el-jem')}`));
    expect(await button(`${fr.place.unsave}, ${named('el-jem')}`)).toBeOnTheScreen();
    expect(toastText()).toBe(fr.place.savedToast);
    await eventually(async () => expect(await backend.notebook.saved()).toEqual(['el-jem']));
    await go('/notebook');
    expect(await tab(`${fr.notebook.saved} 1`)).toBeOnTheScreen();
    await press(button(startingWith(`${named('el-jem')}, ${placeById('el-jem')!.fr.hook}`)));
    await waitFor(() => expect(app.getPathname()).toBe('/place/el-jem'));
    await press(button(`${fr.place.unsave}, ${named('el-jem')}`));
    await eventually(async () => expect(await backend.notebook.saved()).toEqual([]));
  });

  it('y aller : l’itinéraire part vers l’application choisie, les photos vers le navigateur', async () => {
    await openApp('/place/el-jem');
    await press(button(fr.place.go));
    await press(button(fr.place.waze));
    expect(Linking.openURL).toHaveBeenLastCalledWith(
      expect.stringMatching(/^https:\/\/waze\.com\/ul\?ll=35\.\d+,10\.\d+/),
    );
    await press(button(fr.place.photos));
    expect(Linking.openURL).toHaveBeenLastCalledWith(expect.stringContaining('google.com/search'));
    await press(button(fr.place.share));
    expect(Share.share).toHaveBeenCalledWith({
      message: `${named('el-jem')}. ${placeById('el-jem')!.fr.hook}\nhttps://mobennaceur.github.io/Hkeya-/place/el-jem`,
    });
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('aucune application'));
    await press(button(fr.place.photos));
    await waitFor(() => expect(toastText()).toBe(fr.errors.unknown));
  });
});

describe('organiser une sortie', () => {
  it('depuis la page d’un lieu : le jour, l’heure et le retour se calculent, puis la sortie existe', async () => {
    const app = await openApp('/place/zaghouan');
    await press(button(fr.place.plan));
    await waitFor(() => expect(app.getPathname()).toBe('/outing/new'));
    expect(await screen.findByText(fr.outing.leave(fr.regions.tunis))).toBeOnTheScreen();
    // L'heure se lit deux fois : là où on la règle, et en tête du déroulé.
    expect(await screen.findAllByText('9 h')).toHaveLength(2);
    await press(radio('Demain'));
    await press(button(fr.outing.later));
    await press(button(fr.outing.create));
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/outing\/[\w-]{36}$/));
    expect(toastText()).toBe(fr.outing.created);
    await eventually(async () =>
      expect(await backend.outings.list()).toMatchObject([
        { title: '', day: addDays(today(), 1), startsAt: '09:30', from: 'tunis', stops: [{ placeId: 'zaghouan' }] },
      ]),
    );
    // Elle porte le nom de son premier lieu, et remonte à l'accueil.
    expect(await button(`${named('zaghouan')}, ${fr.outing.name}`)).toBeOnTheScreen();
    await go('/');
    expect(await button(startingWith(`${fr.home.next}, ${named('zaghouan')}`))).toBeOnTheScreen();
  });

  it('sans idée : HKEYA en propose une, puis une autre', async () => {
    const app = await openApp('/');
    await press(button(fr.home.surprise));
    await waitFor(() => expect(app.getPathname()).toBe('/outing/new'));
    // Après le titre de l'écran, le nom du lieu proposé.
    const proposed = async () => (await screen.findAllByRole('header'))[1]!.props.children;
    const first = await proposed();
    await press(button(fr.outing.another));
    expect(await proposed()).not.toEqual(first);
    await press(button(fr.outing.create));
    await eventually(async () => {
      const trip = await only();
      expect(trip.day >= nextSaturday(today())).toBe(true);
      expect(planOf(trip).returns).toBeLessThanOrEqual(21 * 60);
    });
  });

  it('régler le déroulé : durée, ordre, pause, lieu en plus, étape retirée', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing()) });
    const stop = (id: string) => button(startingWith(fr.outing.editStop(named(id))));
    await press(stop('zaghouan'));
    await press(button(fr.outing.longer));
    await press(button(fr.outing.down));
    await press(button(fr.actions.close));
    await advance(600);
    await eventually(async () => {
      const { stops } = await only();
      expect(stops.map((s) => s.placeId)).toEqual(['takrouna', 'zaghouan']);
      expect(stops[1]!.minutes).toBe(placeById('zaghouan')!.hours * 60 + 15);
    });

    await press(button(fr.outing.addBreak));
    expect(await button(fr.actions.add)).toBeDisabled();
    await press(button(fr.outing.breaks[0]!));
    await press(button(fr.actions.add));
    await press(button(fr.outing.addPlace));
    await type(fr.map.search, 'hammamet');
    await clear(fr.map.search);
    await type(fr.map.search, 'nabeul');
    await press(button(startingWith(`${named('nabeul')}, `)));
    await press(stop('takrouna'));
    await press(button(fr.actions.remove));
    await advance(600);
    await eventually(async () =>
      expect((await only()).stops.map((s) => s.placeId ?? s.label)).toEqual([
        'zaghouan',
        fr.outing.breaks[0],
        'nabeul',
      ]),
    );
  });

  it('qui vient, quoi emporter, une note : tout se garde, et le programme part sans rien d’intime', async () => {
    await openApp(`/outing/${outing().id}`, { before: () => backend.outings.save(outing()) });
    await type(fr.outing.addPerson, 'Youssef');
    await press(button(fr.actions.add));
    await press(button(fr.outing.packIdeas[0]!));
    await press(checkbox(fr.outing.packIdeas[0]!));
    expect(await screen.findByText(fr.outing.packLeft(0))).toBeOnTheScreen();
    await press(button(fr.outing.packIdeas[1]!));
    await type(fr.outing.note, 'Code 4512');
    await advance(600);
    await eventually(async () =>
      expect(await only()).toMatchObject({
        people: ['Youssef'],
        pack: [{ text: fr.outing.packIdeas[0], done: true }, { text: fr.outing.packIdeas[1], done: false }],
        note: 'Code 4512',
      }),
    ); // prettier-ignore
    await press(button(fr.outing.sendAll));
    const { message } = (Share.share as jest.Mock).mock.calls[0]![0] as { message: string };
    expect(message).toContain('10 h : Zaghouan');
    expect(message).toContain(fr.outing.packIdeas[1]);
    expect(message).not.toMatch(/Youssef|4512/);

    await press(button(fr.outing.calendar));
    expect(createEventInCalendarAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Zaghouan', alarms: expect.any(Array), location: 'Zaghouan' }),
    );
    await press(button(fr.outing.route));
    expect(Linking.openURL).toHaveBeenLastCalledWith(expect.stringContaining('waypoints='));
  });

  it('changer le nom et le jour, puis supprimer après confirmation', async () => {
    const app = await openApp('/outings', { before: () => backend.outings.save(outing()) });
    await press(button(startingWith(named('zaghouan'))));
    await press(button(`${named('zaghouan')}, ${fr.outing.name}`));
    await clear(fr.outing.name);
    expect(await button(fr.actions.save)).toBeDisabled();
    await type(fr.outing.name, 'Anniversaire');
    await press(button(fr.actions.save));
    expect(await header('Anniversaire')).toBeOnTheScreen();
    await press(button(/changer$/i));
    await press(radio('Aujourd’hui'));
    await press(button(fr.actions.close));
    await advance(600);
    await eventually(async () => expect(await only()).toMatchObject({ title: 'Anniversaire', day: today() }));

    await press(button(fr.outing.remove));
    expect(await screen.findByText(fr.outing.removeText)).toBeOnTheScreen();
    await press(button(fr.actions.cancel));
    expect(await backend.outings.list()).toHaveLength(1);
    await press(button(fr.outing.remove));
    const both = await screen.findAllByRole('button', { name: fr.outing.remove });
    await press(Promise.resolve(both.at(-1)!));
    await waitFor(() => expect(app.getPathname()).toBe('/outings'));
    expect(await screen.findByText(fr.outings.emptyTitle)).toBeOnTheScreen();
    await eventually(async () => expect(await backend.outings.list()).toEqual([]));
  });

  it('une sortie supprimée ailleurs s’explique', async () => {
    await openApp('/outing/99999999-9999-4999-8999-999999999999');
    expect(await screen.findByText(fr.errors.outingGone)).toBeOnTheScreen();
  });
});

describe('garder la trace', () => {
  it('« J’y suis allé » remplit la carte du carnet, se corrige et se retire', async () => {
    await openApp('/place/kairouan');
    await press(button(fr.place.visit));
    await type(fr.outing.note, 'Les makrouds !');
    await press(button(fr.visit.save));
    await eventually(async () =>
      expect(await backend.notebook.visits()).toEqual([{ placeId: 'kairouan', day: today(), note: 'Les makrouds !' }]),
    );
    expect(await button(startingWith(fr.place.visited(fr.time.today)))).toBeOnTheScreen();
    await go('/notebook');
    expect(await screen.findByText(fr.regions.kairouan)).toBeOnTheScreen();
    await press(tab(`${fr.notebook.visited} 1`));
    await press(button(startingWith(`${named('kairouan')}, Les makrouds`)));
    await press(button(startingWith(fr.place.visited(fr.time.today))));
    await press(button(fr.visit.remove));
    await eventually(async () => expect(await backend.notebook.visits()).toEqual([]));
  });

  it('les vingt-quatre gouvernorats visités : le carnet le dit', async () => {
    await openApp('/notebook', {
      before: async () => {
        for (const region of REGIONS)
          await backend.notebook.saveVisit({ placeId: placesIn(region)[0]!.id, day: today(), note: '' });
      },
    });
    expect(await screen.findByText(fr.notebook.passportDone)).toBeOnTheScreen();
  });

  it('la veille d’une sortie, un avis attend sur l’accueil ; le lendemain, il propose de remplir le carnet', async () => {
    const past = outing({ id: '22222222-2222-4222-8222-222222222222', day: addDays(today(), -1), title: 'Hier' });
    const app = await openApp('/', {
      before: async () => {
        await backend.outings.save(outing({ pack: [{ id: 'p', text: 'Eau', done: false }] }));
        await backend.outings.save(past);
      },
    });
    await press(button(fr.home.notices(2)));
    expect(await button(new RegExp(`Départ à 9 h\\. ${fr.outing.packLeft(1)}`))).toBeOnTheScreen();
    expect(await button(new RegExp(fr.notices.afterText))).toBeOnTheScreen();
    await press(button(fr.actions.back));
    expect(await button(fr.home.notices(0))).toBeOnTheScreen();
    await press(button(fr.home.notices(0)));
    await press(button(new RegExp(fr.notices.afterText)));
    await waitFor(() => expect(app.getPathname()).toBe(`/outing/${past.id}`));
  });

  it('proposer un lieu : la saisie se vérifie, un brouillon se retrouve, l’envoi se voit au carnet', async () => {
    const app = await openApp('/suggest');
    await press(button(fr.suggest.send));
    expect(await screen.findAllByText(fr.fields.required)).toHaveLength(2);
    await type(fr.suggest.name, 'Plage de Rimel');
    await type(fr.suggest.why, 'court');
    await press(button(fr.suggest.send));
    expect(await screen.findByText(/caractères au moins/)).toBeOnTheScreen();
    await advance(1500);
    await press(button(fr.actions.close));
    await go('/suggest');
    expect(await screen.findByDisplayValue('Plage de Rimel')).toBeOnTheScreen();
    await type(fr.suggest.why, ' mais avec des dunes, une épave et personne le matin.');
    await press(button(`${fr.suggest.region}, ${fr.regions.tunis}`));
    await press(radio(fr.regions.bizerte));
    await press(radio(fr.kinds.sea));
    await press(button(fr.suggest.send));
    await waitFor(() => expect(app.getPathname()).not.toBe('/suggest'));
    expect(toastText()).toBe(fr.suggest.sent);
    expect(await backend.suggestions.mine()).toMatchObject([
      { name: 'Plage de Rimel', region: 'bizerte', kind: 'sea', status: 'received' },
    ]);
    await go('/notebook');
    await press(tab(`${fr.notebook.suggested} 1`));
    // En démonstration, personne ne la reçoit : l'écran le dit.
    expect(await screen.findByText(fr.suggest.statusDemo)).toBeOnTheScreen();
    await press(button(`${fr.suggest.withdraw}, Plage de Rimel`));
    await eventually(async () => expect(await backend.suggestions.mine()).toEqual([]));
  });
});

describe('langues et réglages', () => {
  it.each(['ar', 'tn'] as const)('%s : l’accueil, une page et les réglages sont traduits, de droite à gauche', async (locale) => {
    const { messages } = LOCALES[locale];
    const app = await openApp('/', { locale });
    expect(await header(messages.home.title)).toBeOnTheScreen();
    expect(app.toJSON()).toBeTruthy();
    expect(JSON.stringify(app.toJSON())).toContain('"direction":"rtl"');
    await go('/place/djerba');
    expect(await header(placeById('djerba')![locale].name)).toBeOnTheScreen();
    await go('/settings');
    expect(await header(messages.settings.outings)).toBeOnTheScreen();
  }); // prettier-ignore

  it('changer de langue, d’apparence et de taille depuis les réglages', async () => {
    await openApp('/settings');
    await press(button(`${fr.settings.textSize}, ${fr.settings.textNormal}`));
    await press(radio(fr.settings.textLarger));
    await press(button(fr.actions.close));
    await press(button(`${fr.settings.appearance}, ${fr.settings.light}`));
    await press(radio(fr.settings.night));
    await press(button(`${fr.settings.language}, ${LOCALES.fr.label}`));
    await press(radio(LOCALES.ar.label));
    expect(usePreferences.getState()).toMatchObject({ textScale: 'larger', appearance: 'night', locale: 'ar' });
    expect(await header(LOCALES.ar.messages.settings.outings)).toBeOnTheScreen();
  });

  it('couper les avis les retire de l’accueil', async () => {
    await openApp('/settings', { before: () => backend.outings.save(outing()) });
    await press(switched(fr.settings.remindBefore));
    await go('/');
    expect(await button(fr.home.notices(0))).toBeOnTheScreen();
  });
});
