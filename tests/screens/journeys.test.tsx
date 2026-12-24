import { act, screen, waitFor } from '@testing-library/react-native';

import { usePreferences } from '@/features/preferences/store';
import { useDrafts } from '@/features/record/drafts';
import { LOCALES } from '@/i18n';
import { backend } from '@/services';
import { keys, queryClient } from '@/services/query';
import { recordings } from '@/services/recordings';

import { MEMBER, openApp, speaker } from './app';
import { button, draft, eventually, fr, go, press, startingWith, type } from './helpers';

jest.mock('@/services/audio/engine', () => jest.requireActual('./app').mockAudioEngine);

afterEach(async () => {
  queryClient.clear();
});

describe('première ouverture', () => {
  it('choisir sa langue, peindre un carreau, puis écouter', async () => {
    const app = await openApp('/', { firstTime: true });
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    await press(screen.findByRole('radio', { name: 'العربيّة' }));
    expect(usePreferences.getState().locale).toBe('ar');
    await press(screen.findByRole('radio', { name: 'Français' }));
    await press(button(fr.actions.continue));
    for (let i = 0; i < 5; i++) await press(button(fr.onboarding.tileHint));
    expect(await screen.findByText(fr.onboarding.tileDone)).toBeOnTheScreen();
    await press(button(fr.actions.continue));
    await press(button(fr.onboarding.start));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText(new RegExp(`${fr.home.today}|${fr.home.tonight}`))).toBeOnTheScreen();
    expect(usePreferences.getState().onboarded).toBe(true);
  });

  it('un lien vers une histoire s’ouvre sans passer par la présentation', async () => {
    const app = await openApp('/story/demo-elyssa', { firstTime: true });
    expect(await screen.findByRole('header', { name: 'La peau de bœuf' })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/story/demo-elyssa');
  });
});

describe('écouter', () => {
  it('lancer une histoire, ouvrir le lecteur, suivre le texte, puis trouver le carreau sur le mur', async () => {
    const app = await openApp('/story/demo-elyssa');
    await press(button(fr.story.play));
    await act(async () => speaker.say({ positionMs: 2000 }));
    // Le bouton de la fiche et celui du lecteur replié disent la même chose.
    expect(await screen.findAllByRole('button', { name: fr.story.pause })).toHaveLength(2);
    await press(button(`${fr.player.open}, La peau de bœuf`));
    await waitFor(() => expect(app.getPathname()).toBe('/player'));
    const story = await backend.stories.byId('demo-elyssa');
    const second = story.segments![1]!;
    await act(async () => speaker.say({ positionMs: second.s + 500 }));
    expect(await button(second.t)).toBeSelected();
    await press(button(fr.player.speedValue('×1')));
    expect(await button(fr.player.speedValue('×1,2'))).toBeOnTheScreen();
    await act(async () => speaker.say({ playing: false, finished: true, positionMs: story.durationMs }));
    expect(await screen.findByText(fr.player.tilePlaced)).toBeOnTheScreen();

    await press(button(fr.actions.close));
    await press(button(fr.actions.back));
    await press(screen.findByRole('tab', { name: fr.tabs.wall }));
    expect(await screen.findByText(fr.wall.count(1))).toBeOnTheScreen();
  });

  it('le mur d’un visiteur rejoint son compte à la connexion', async () => {
    await openApp('/story/demo-elyssa');
    await press(button(fr.story.play));
    await act(async () => speaker.say({ playing: false, finished: true, positionMs: 1 }));
    await act(async () => void (await backend.auth.signUp(MEMBER)));
    await eventually(async () =>
      expect(await backend.library.progress()).toMatchObject([
        { storyId: 'demo-elyssa', completedAt: expect.any(String) },
      ]),
    );
  });
});

describe('explorer', () => {
  it('chercher, ne rien trouver, effacer, puis filtrer par thème', async () => {
    const app = await openApp('/explore');
    await type(fr.explore.searchLabel, 'harissa');
    expect(await screen.findByText('Une poignée, c’est combien ?')).toBeOnTheScreen();
    expect(await screen.findByText(fr.explore.results(1, false))).toBeOnTheScreen();
    await type(fr.explore.searchLabel, ' introuvable');
    expect(await screen.findByText(fr.explore.noResultTitle)).toBeOnTheScreen();
    await press(button(fr.explore.clearFilters));
    await press(button(fr.themes.bhar));
    expect(await screen.findByText('بستانٌ في البحر')).toBeOnTheScreen();
    expect(app.getSearchParams()).toMatchObject({ theme: 'bhar' });
    await press(button(fr.explore.sort));
    await press(screen.findByRole('radio', { name: fr.explore.thanked }));
    await waitFor(() => expect(app.getSearchParams()).toMatchObject({ theme: 'bhar', sort: 'thanked' }));
  });

  it('ignore un filtre inconnu venu d’un lien', async () => {
    await openApp('/explore?theme=nimporte&region=paris');
    expect(await screen.findByText(fr.explore.byTheme)).toBeOnTheScreen();
  });
});

describe('compte', () => {
  it('garder une histoire sans compte mène à l’inscription, avec la raison, puis garde l’histoire', async () => {
    const app = await openApp('/story/demo-elyssa');
    await press(button(fr.story.save));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-up'));
    expect(await screen.findByText(fr.auth.why.save)).toBeOnTheScreen();
    expect(await screen.findByText(fr.auth.demoNote)).toBeOnTheScreen();

    await press(button(fr.auth.signUp));
    expect(await screen.findAllByText(fr.fields.required)).toHaveLength(1);
    await type(fr.auth.name, 'Leila');
    await type(fr.auth.email, 'leila');
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.fields.email)).toBeOnTheScreen();
    await type(fr.auth.email, '@exemple.tn');
    await type(fr.auth.password, 'court');
    await press(button(fr.auth.signUp));
    expect(await screen.findByText(fr.fields.tooShort(8))).toBeOnTheScreen();
    await type(fr.auth.password, 'scous1');
    await press(button(fr.auth.signUp));

    // L'intention d'origine s'accomplit sans qu'on ait à la répéter, et l'écran le confirme.
    await waitFor(() => expect(app.getPathname()).toBe('/story/demo-elyssa'));
    await eventually(async () => expect(await backend.library.savedIds()).toEqual(['demo-elyssa']));
    expect(await button(fr.story.saved)).toBeSelected();
    expect(await screen.findAllByText(fr.story.saved)).toHaveLength(2);
  });

  it('un mauvais mot de passe est expliqué, et la personne connue ici se voit proposer la connexion', async () => {
    const app = await openApp('/story/demo-elyssa', { member: true });
    await waitFor(() => expect(usePreferences.getState().hadAccount).toBe(true));
    await act(async () => backend.auth.signOut());
    await press(button(fr.story.thank));
    await waitFor(() => expect(app.getPathname()).toBe('/auth/sign-in'));
    await type(fr.auth.email, MEMBER.email);
    await type(fr.auth.password, 'mauvais1');
    await press(button(fr.auth.signIn));
    expect(await screen.findByText(fr.errors.credentials)).toBeOnTheScreen();
  });

  it('supprimer son compte demande d’écrire le mot exact', async () => {
    await openApp('/settings', { member: true });
    await press(button(fr.settings.deleteAccount));
    const confirm = await button(fr.settings.deleteConfirm);
    expect(confirm).toBeDisabled();
    await type(fr.settings.deleteType(fr.settings.deleteWord), 'supprimer');
    await press(button(fr.settings.deleteConfirm));
    await eventually(async () => expect(await backend.auth.session()).toBeNull());
    await expect(backend.auth.signIn(MEMBER)).rejects.toMatchObject({ code: 'credentials' });
  });
});

describe('raconter', () => {
  it('un formulaire incomplet dit quoi faire, puis l’histoire paraît', async () => {
    const app = await openApp('/', { member: true });
    await draft();
    await go('/publish/prise-1');
    await press(button(fr.publish.submitPublic));
    expect(await screen.findByText(fr.fields.required)).toBeOnTheScreen();
    expect(await screen.findByText(fr.fields.theme)).toBeOnTheScreen();
    expect(await screen.findByText(fr.publish.consentError)).toBeOnTheScreen();

    await type(fr.publish.titleLabel, 'La radio sur le toit');
    await press(screen.findByRole('radio', { name: fr.themes.koura }));
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));

    await waitFor(() => expect(app.getPathname()).toMatch(/^\/story\//));
    expect(await screen.findByRole('header', { name: 'La radio sur le toit' })).toBeOnTheScreen();
    expect(await screen.findByText(fr.publish.published)).toBeOnTheScreen();
    expect(useDrafts.getState().drafts).toEqual([]);
    expect(usePreferences.getState().lastPublish).toEqual({ lang: 'fr', region: null });
  });

  it('l’histoire parue rejoint aussitôt « Mes histoires »', async () => {
    const app = await openApp('/profile', { member: true });
    await eventually(() => expect(queryClient.getQueryData(keys.mine)).toEqual([]));
    await draft({ title: 'La radio sur le toit', theme: 'koura' });
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    await press(button(fr.publish.submitPublic));
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/story\//));
    await go('/profile');
    expect(await screen.findByRole('link', { name: startingWith('La radio sur le toit') })).toBeOnTheScreen();
  });

  it('une histoire pour soi se publie sans accord à cocher', async () => {
    await openApp('/', { member: true });
    await draft({ title: 'Pour moi', theme: 'dhikra' });
    await go('/publish/prise-1');
    await press(screen.findByRole('radio', { name: startingWith(fr.publish.whoPrivate) }));
    expect(screen.queryByRole('checkbox', { name: fr.publish.consent })).toBeNull();
    await press(button(fr.publish.submitPrivate));
    expect(await screen.findByText(fr.story.onlyYou)).toBeOnTheScreen();
    expect((await backend.stories.list({ q: 'Pour moi' })).items).toEqual([]);
  });

  it('sans réseau, le brouillon reste entier', async () => {
    await openApp('/', { member: true });
    await draft({ title: 'Hors ligne', theme: 'bhar' });
    await go('/publish/prise-1');
    await press(screen.findByRole('checkbox', { name: fr.publish.consent }));
    backend.demo!.setOffline(true);
    await press(button(fr.publish.submitPublic));
    expect(await screen.findByText(fr.publish.draftKept)).toBeOnTheScreen();
    expect(useDrafts.getState().drafts).toHaveLength(1);
    backend.demo!.setOffline(false);
  });
});

describe('quand ça ne va pas', () => {
  it('sans réseau et sans rien en mémoire : la cause, puis un nouvel essai qui marche', async () => {
    await openApp('/teller/demo-selma');
    backend.demo!.setOffline(true);
    await act(async () => queryClient.clear());
    await go('/story/demo-harissa');
    // Deux nouveaux essais discrets, puis l'explication.
    expect(await screen.findByText(fr.errors.network, {}, { timeout: 6000 })).toBeOnTheScreen();
    backend.demo!.setOffline(false);
    await press(button(fr.actions.retry));
    expect(await screen.findByRole('header', { name: 'Une poignée, c’est combien ?' })).toBeOnTheScreen();
  }, 15_000);

  it('une histoire retirée ne survit pas dans la mémoire du téléphone', async () => {
    await openApp('/', { member: true });
    const story = await backend.stories.publish({
      recording: await recordings.keep('file:///prise.m4a', 'retiree'), durationMs: 9000, title: 'Bientôt retirée', summary: '',
      lang: 'fr', theme: 'houma', region: null, place: '', visibility: 'public',
    }); // prettier-ignore
    const { router } = jest.requireActual('expo-router');
    await act(async () => router.push(`/story/${story.id}`));
    expect(await screen.findByRole('header', { name: 'Bientôt retirée' })).toBeOnTheScreen();
    await act(async () => router.back());
    // Quelques secondes plus tard : la copie est encore toute fraîche, il faut pourtant revérifier.
    await backend.stories.remove(story.id);
    await act(async () => router.push(`/story/${story.id}`));
    expect(await screen.findByText(fr.errors.notFound)).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Bientôt retirée' })).toBeNull();
  });

  it('une histoire disparue et une adresse inconnue sont expliquées', async () => {
    await openApp('/story/inconnue');
    expect(await screen.findByText(fr.errors.notFound)).toBeOnTheScreen();
    await openApp('/nulle/part');
    expect(await screen.findByText(fr.errors.notFoundPage)).toBeOnTheScreen();
  });
});

describe('langues et sens de lecture', () => {
  it.each(['ar', 'tn'] as const)('en %s, l’interface entière passe de droite à gauche', async (locale) => {
    await openApp('/settings', { locale });
    const { messages } = LOCALES[locale];
    const title = await screen.findByRole('header', { name: messages.settings.title });
    let node: typeof title.parent = title;
    let direction: string | undefined;
    while (node && !direction) {
      direction = ([node.props.style].flat(9) as { direction?: string }[]).find((s) => s?.direction)?.direction;
      node = node.parent;
    }
    expect(direction).toBe('rtl');
  });

  it('changer de langue dans les paramètres change tout de suite l’écran', async () => {
    await openApp('/settings');
    await press(button(`${fr.settings.language}, Français`));
    await press(screen.findByRole('radio', { name: 'تونسي' }));
    expect(await screen.findByRole('header', { name: LOCALES.tn.messages.settings.title })).toBeOnTheScreen();
  });
});
