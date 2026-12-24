import { act, fireEvent, screen, userEvent, waitFor, within } from '@testing-library/react-native';

import { usePlayer } from '@/features/player/store';
import { backend } from '@/services';
import { AppError } from '@/services/errors';
import { keys, queryClient } from '@/services/query';

import { MEMBER, openApp, speaker } from './app';
import { advance, button, eventually, fr, go, hold, press, publish, radio, router, signedIn, startingWith, toastText, type } from './helpers'; // prettier-ignore

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

const OTHER = { name: 'Karim', email: 'karim@exemple.tn', password: 'couscous1' };

/**
 * Un vrai serveur ne répond pas à tout en même temps. Ici la fiche répond la première, les listes ensuite :
 * c'est l'ordre qui faisait disparaître l'écran avant son message.
 */
const slowLists = () => {
  const { list } = backend.stories;
  jest.spyOn(backend.stories, 'list').mockImplementation(async (...args) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return list(...args);
  });
};

describe('signaler et bloquer', () => {
  it('sans compte : l’inscription, puis la feuille de signalement s’ouvre toute seule', async () => {
    const app = await openApp('/story/demo-harissa');
    await press(button(fr.actions.more));
    await press(button(fr.safety.reportStory));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    expect(await screen.findByText(fr.auth.why.report)).toBeOnTheScreen();
    await type(fr.auth.name, MEMBER.name);
    await type(fr.auth.email, MEMBER.email);
    await type(fr.auth.password, MEMBER.password);
    await press(button(fr.auth.signUp));
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-harissa'));
    await eventually(() => expect(screen.getByRole('header', { name: fr.safety.reportTitle })).toBeOnTheScreen());
    expect(await button(fr.safety.send)).toBeDisabled();
  });

  it('signaler une histoire : le motif, le message, la sortie, et l’histoire disparaît des listes', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await go('/story/demo-harissa');
    slowLists();
    await press(button(fr.story.play));
    await act(async () => speaker.say({ positionMs: 1000 }));
    await press(button(fr.actions.more));
    await press(button(fr.safety.reportStory));
    // Une seule feuille : elle change de contenu. iOS n'en ouvrirait pas une seconde pendant que la première se ferme.
    expect(screen.queryByRole('button', { name: fr.safety.block })).toBeNull();
    await press(radio(fr.safety.reasons.privacy));
    await type(fr.safety.details, 'On me nomme.');
    await press(button(fr.safety.send));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText(fr.demo.report)).toBeOnTheScreen();
    expect(usePlayer.getState().story).toBeNull();
    jest.restoreAllMocks();
    expect((await backend.stories.list({ q: 'harissa' })).items).toEqual([]);
  });

  it('bloquer une personne ramène à l’accueil d’un coup, puis on la débloque depuis les paramètres', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await go('/story/demo-harissa');
    await go('/teller/demo-selma');
    slowLists();
    await press(button(fr.actions.more));
    await press(button(fr.safety.block));
    expect(await screen.findByText(fr.safety.blockText)).toBeOnTheScreen();
    await press(button(fr.safety.blockConfirm));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const { name } = (await backend.people.blocked())[0]!;
    expect(await screen.findByText(fr.safety.blocked(name))).toBeOnTheScreen();

    jest.restoreAllMocks();
    await go('/settings/blocked');
    await press(button(fr.settings.unblock));
    expect(await screen.findByText(fr.settings.unblocked(name))).toBeOnTheScreen();
    expect(await screen.findByText(fr.settings.blockedEmptyTitle)).toBeOnTheScreen();
  });
});

describe('un serveur lent qui finit par refuser', () => {
  it('« Garder » refusé après avoir quitté l’écran s’explique quand même', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await go('/story/demo-elyssa');
    await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual([]));
    const server = hold(backend.library, 'setSaved');
    await press(button(fr.story.save));
    expect(await button(fr.story.saved)).toBeOnTheScreen();
    await act(async () => router().back());
    await server.refuse(new AppError('network'));
    expect(toastText()).toBe(fr.errors.network);
  });

  it('de deux « Garder », seul celui qui est refusé revient en arrière', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await go('/story/demo-elyssa');
    await eventually(() => expect(queryClient.getQueryData(keys.saved)).toEqual([]));
    const server = hold(backend.library, 'setSaved');
    // La relecture échoue aussi : rien d'autre que le retour en arrière ne corrigera la liste.
    jest.spyOn(backend.library, 'savedIds').mockRejectedValue(new AppError('network'));
    await press(button(fr.story.save));
    await act(async () => router().back());
    await go('/story/demo-harissa');
    await press(button(fr.story.save));
    await eventually(() => expect(server.waiting).toHaveLength(2));
    await server.refuse(new AppError('network'));
    expect(queryClient.getQueryData(keys.saved)).toEqual(['demo-harissa']);
    await server.refuse(new AppError('network'));
    expect(queryClient.getQueryData(keys.saved)).toEqual([]);
  });

  it('un blocage refusé après avoir fermé la feuille s’explique quand même', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await go('/teller/demo-selma');
    const server = hold(backend.people, 'setBlocked');
    await press(button(fr.actions.more));
    await press(button(fr.safety.block));
    await press(button(fr.safety.blockConfirm));
    await press(button(fr.actions.close));
    await advance(500);
    await server.refuse(new AppError('network'));
    expect(toastText()).toBe(fr.errors.network);
    expect(app.getPathname()).toBe('/teller/demo-selma');
  });

  it('« débloqué » se dit sans attendre que les listes soient relues', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await act(async () => backend.people.setBlocked('demo-selma', true));
    await go('/settings/blocked');
    await button(fr.settings.unblock);
    jest.spyOn(backend.people, 'blocked').mockImplementation(() => new Promise(() => undefined));
    await press(button(fr.settings.unblock));
    await advance(500);
    expect(toastText()).toBe(fr.settings.unblocked((await backend.people.teller('demo-selma')).name));
  });

  it('ouvrir une notification sans réseau n’annonce pas une panne que la personne n’a pas causée', async () => {
    await openApp('/', { member: true });
    await signedIn();
    await go('/notifications');
    jest.spyOn(backend.inbox, 'markRead').mockRejectedValue(new AppError('network'));
    await press(screen.findAllByRole('link').then((all) => all[0]!));
    await advance(500);
    expect(toastText()).toBeNull();
    await go('/notifications');
    await press(button(fr.inbox.markAll));
    await advance(500);
    expect(toastText()).toBe(fr.errors.network);
  });
});

describe('mes histoires', () => {
  it('supprimer puis quitter la fiche : la réponse ne ferme pas l’écran où l’on est', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    const mine = await publish({ title: 'À supprimer' });
    await go('/following');
    await go(`/story/${mine.id}`);
    const server = hold(backend.stories, 'remove');
    await press(button(fr.actions.more));
    await press(button(fr.story.deleteConfirm));
    await press(button(fr.story.deleteConfirm));
    await press(screen.findAllByRole('button', { name: fr.actions.close }).then((all) => all[0]!));
    await advance(400);
    await act(async () => router().back());
    expect(app.getPathname()).toBe('/following');
    await server.accept();
    expect(app.getPathname()).toBe('/following');
    expect(toastText()).toBe(fr.story.deleted);
  });

  it('supprimer : le message et la sortie arrivent même si le serveur met les listes à jour en retard', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    const story = await publish({ title: 'À effacer' });
    await go(`/story/${story.id}`);
    await screen.findByRole('header', { name: 'À effacer' });
    // Des listes qui ne répondent jamais : la confirmation ne doit rien attendre d'elles.
    jest.spyOn(backend.stories, 'list').mockImplementation(() => new Promise(() => undefined));
    await press(button(fr.actions.more));
    await press(button(fr.story.deleteConfirm));
    expect(await screen.findByText(fr.story.deleteText)).toBeOnTheScreen();
    await press(button(fr.story.deleteConfirm));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText(fr.story.deleted)).toBeOnTheScreen();
    expect(screen.queryByText(fr.errors.notFound)).toBeNull();
  });

  it('modifier : quitter un formulaire changé se confirme, enregistrer met la fiche à jour', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    const story = await publish({ title: 'La radio' });
    await go(`/story/${story.id}`);
    await press(button(fr.actions.more));
    await press(button(fr.story.editTitle));
    await waitFor(() => expect(app.getPathname()).toBe(`/story/edit/${story.id}`));
    await type(fr.publish.titleLabel, ' sur le toit');

    await press(button(fr.actions.close));
    expect(await screen.findByText(fr.form.leaveText)).toBeOnTheScreen();
    await press(button(fr.form.stay));
    expect(app.getPathname()).toBe(`/story/edit/${story.id}`);

    await press(button(fr.actions.save));
    await waitFor(() => expect(app.getPathname()).toBe(`/story/${story.id}`));
    expect(await screen.findByText(fr.story.updated)).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: 'La radio sur le toit' })).toBeOnTheScreen();
  });

  it('l’adresse de modification d’une histoire qui n’est pas à soi n’ouvre aucun formulaire', async () => {
    await openApp('/story/edit/demo-elyssa', { member: true });
    await signedIn();
    expect(await screen.findByText(fr.errors.forbidden)).toBeOnTheScreen();
    expect(screen.queryByLabelText(fr.publish.titleLabel)).toBeNull();
    expect(screen.queryByRole('button', { name: fr.actions.save })).toBeNull();
  });

  it('un formulaire intact se quitte sans question, un formulaire changé peut se perdre exprès', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    await go('/settings/profile');
    await screen.findByLabelText(fr.profile.name);
    await press(button(fr.actions.close));
    await waitFor(() => expect(app.getPathname()).toBe('/'));

    await go('/settings/profile');
    await type(fr.profile.name, ' du Kef');
    await press(button(fr.actions.close));
    await press(button(fr.form.leave));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect((await backend.people.me()).name).toBe(MEMBER.name);
  });

  it('modifier son profil : la région, la porte et le nom ; un nom réservé est expliqué', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    const before = await backend.people.me();
    await go('/settings/profile');
    await press(button(fr.profile.newDoor));
    await press(button(startingWith(fr.profile.region)));
    await press(radio(fr.regions.kef));
    const name = await screen.findByLabelText(fr.profile.name);
    await fireEvent.changeText(name, 'HKEYA');
    await press(button(fr.actions.save));
    expect(await screen.findByText(fr.fields.nameReserved)).toBeOnTheScreen();
    await fireEvent.changeText(name, 'Leïla');
    await press(button(fr.actions.save));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText(fr.profile.saved)).toBeOnTheScreen();
    const after = await backend.people.me();
    expect(after).toMatchObject({ name: 'Leïla', region: 'kef' });
    expect(after.doorSeed).not.toBe(before.doorSeed);
  });
});

describe('ouvrir un écran', () => {
  it('deux appuis rapides n’en ouvrent pas deux', async () => {
    const app = await openApp('/story/demo-elyssa');
    const save = await button(fr.story.save);
    const tap = () => save.props.onClick({ stopPropagation: () => undefined, preventDefault: () => undefined });
    await act(async () => (tap(), tap()));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    await act(async () => router().back());
    expect(app.getPathname()).toBe('/story/demo-elyssa');
  });

  it('d’une histoire à une autre du même thème, retour ramène à la première', async () => {
    const app = await openApp('/story/demo-elyssa');
    await press(screen.findByRole('link', { name: startingWith('زهورٌ كلَّ يوم') }));
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-aziza'));
    await act(async () => router().back());
    expect(app.getPathname()).toBe('/story/demo-elyssa');
  });
});

describe('suivre et être prévenu', () => {
  it('suivre une porte, la retrouver dans sa liste, puis cesser', async () => {
    await openApp('/teller/demo-selma', { member: true });
    await signedIn();
    await press(button(fr.profile.follow));
    const { name } = await backend.people.teller('demo-selma');
    expect(await screen.findByText(fr.profile.followed(name))).toBeOnTheScreen();
    await go('/following');
    await press(screen.findByRole('link', { name: startingWith(name) }));
    await press(screen.findAllByRole('button', { name: fr.profile.following }).then((all) => all.at(-1)!));
    await eventually(async () => expect(await backend.people.followingIds()).toEqual([]));
  });

  it('un suivi refusé revient en arrière et s’explique', async () => {
    await openApp('/teller/demo-selma', { member: true });
    await signedIn();
    jest.spyOn(backend.people, 'setFollowing').mockRejectedValue(new AppError('forbidden'));
    await press(button(fr.profile.follow));
    expect(await screen.findByText(fr.errors.forbidden)).toBeOnTheScreen();
    expect(await button(fr.profile.follow)).toBeOnTheScreen();
  });

  it('une notification ouverte devient lue, les autres attendent « Tout marquer comme lu »', async () => {
    const app = await openApp('/', { member: true });
    await signedIn();
    const mine = await publish({ title: 'Ma rue' });
    await backend.auth.signOut();
    await backend.auth.signUp(OTHER);
    await backend.library.setThanked(mine.id, true);
    await backend.auth.signOut();
    await act(async () => backend.auth.signIn(MEMBER));

    await go('/notifications');
    const thanks = fr.inbox.thanks(OTHER.name, 'Ma rue');
    const notice = await screen.findByRole('link', { name: startingWith(thanks) });
    expect(notice.props.accessibilityLabel).toContain(fr.inbox.unreadItem);
    await press(Promise.resolve(notice));
    await waitFor(() => expect(app.getPathname()).toBe(`/story/${mine.id}`));
    await eventually(async () => {
      const item = (await backend.inbox.list()).find((i) => i.kind === 'thanks');
      expect(item?.readAt).toEqual(expect.any(String));
    });
    expect((await backend.inbox.list()).some((i) => !i.readAt)).toBe(true);
    await press(button(fr.actions.back));
    await press(button(fr.inbox.markAll));
    await eventually(async () => expect((await backend.inbox.list()).every((i) => i.readAt)).toBe(true));
    await waitFor(() => expect(screen.queryByRole('button', { name: fr.inbox.markAll })).toBeNull());
  });
});

describe('explorer loin', () => {
  it('fait défiler plus de douze histoires, sans doublon', async () => {
    await openApp('/', { member: true });
    await signedIn();
    for (const title of ['Treizième', 'Quatorzième', 'Quinzième']) await publish({ title, theme: 'koura' });
    await go('/explore?sort=thanked');
    await screen.findByText(fr.explore.results(12, true));
    let list = screen.getByRole('link', { name: startingWith('Treizième') });
    while (list.type !== 'RCTScrollView') list = list.parent!;
    const layoutMeasurement = { height: 600, width: 390 };
    for (const y of [700, 1400, 2100]) {
      await userEvent.scrollTo(list, { y, layoutMeasurement, contentSize: { height: 1500, width: 390 } });
      await advance(300);
    }
    expect(await screen.findByText(fr.explore.results(15, false))).toBeOnTheScreen();
  });

  it('le filtre de langue et l’ordre par mercis changent vraiment la liste', async () => {
    await openApp('/', { member: true });
    await signedIn();
    const first = await publish({ title: 'Ancienne et remerciée' });
    await publish({ title: 'Toute récente' });
    await publish({ title: 'حكاية جديدة', lang: 'tn' });
    await backend.auth.signOut();
    await backend.auth.signUp(OTHER);
    await backend.library.setThanked(first.id, true);

    await go('/explore?lang=fr&sort=thanked');
    await screen.findByRole('link', { name: startingWith('Toute récente') });
    const titles = () => screen.getAllByRole('link').map((link) => String(link.props.accessibilityLabel));
    expect(titles().slice(0, 2)).toEqual(
      [startingWith('Ancienne et remerciée'), startingWith('Toute récente')].map((r) => expect.stringMatching(r)),
    );
    expect(screen.queryByRole('link', { name: startingWith('حكاية جديدة') })).toBeNull();
    // Rien d'une autre langue, parmi les exemples non plus.
    expect(titles().filter((title) => /^[\u0600-\u06ff]/.test(title))).toEqual([]);
  });

  it('ses langues restreignent les thèmes, jamais une recherche, et l’on peut regarder plus loin', async () => {
    const { usePreferences } = jest.requireActual(
      '@/features/preferences/store',
    ) as typeof import('@/features/preferences/store');
    await openApp('/explore');
    await act(async () => usePreferences.getState().set({ listenLangs: ['fr'] }));
    // « ghorba » n'existe ici qu'en arabe ou en derja.
    await press(button(fr.themes.ghorba));
    expect(await screen.findByText(fr.explore.hiddenByLangs)).toBeOnTheScreen();
    await press(button(fr.explore.allLangs));
    expect(await screen.findByText('شريطٌ من مرسيليا')).toBeOnTheScreen();

    // La flèche de retour ramène au mur des thèmes.
    await press(button(fr.actions.back));
    expect(await screen.findByText(fr.explore.byTheme)).toBeOnTheScreen();
    await type(fr.explore.searchLabel, 'مرسيليا');
    expect(await screen.findByText('شريطٌ من مرسيليا')).toBeOnTheScreen();
  });

  it('un second appui sur l’onglet revient au mur des thèmes', async () => {
    await openApp('/explore?theme=bhar');
    expect(await screen.findByText('بستانٌ في البحر')).toBeOnTheScreen();
    await press(screen.findByRole('tab', { name: fr.tabs.explore }));
    expect(await screen.findByText(fr.explore.byTheme)).toBeOnTheScreen();
  });

  it('une histoire sans région garde le nom de son lieu', async () => {
    await openApp('/', { member: true });
    await signedIn();
    const story = await publish({ title: 'Ailleurs', region: null, place: 'Montréal' });
    await go(`/story/${story.id}`);
    expect(await screen.findByText('Montréal')).toBeOnTheScreen();
    await go(`/teller/${story.teller.id}`);
    const row = await screen.findByRole('link', { name: startingWith('Ailleurs') });
    expect(within(row).getByText('Montréal')).toBeOnTheScreen();
    expect(row.props.accessibilityLabel).toContain('Montréal');
  });
});
