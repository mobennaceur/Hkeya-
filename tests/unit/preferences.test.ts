import AsyncStorage from '@react-native-async-storage/async-storage';

import { PREFERENCES_KEY, usePreferences } from '@/features/preferences/store';

/** Ferme l'application, change ce que l'appareil a gardé, et la rouvre. */
async function reopen(state: object, version = 2) {
  usePreferences.getState().reset();
  await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify({ state, version }));
  await usePreferences.persist.rehydrate();
  return usePreferences.getState();
}

const good = {
  locale: 'tn',
  onboarded: true,
  appearance: 'night',
  textScale: 'large',
  from: 'sfax',
  here: { lat: 34.74, lng: 10.76 },
  tastes: ['sea', 'craft'],
  remindBefore: false,
  seen: ['un avis'],
};

it('retrouve les réglages tels qu’ils étaient', async () => {
  expect(await reopen(good)).toMatchObject(good);
});

it.each([
  ['locale', 'xx', 'fr'],
  ['locale', null, 'fr'],
  ['appearance', 'sepia', 'light'],
  ['textScale', 'énorme', 'normal'],
  ['from', 'atlantide', 'tunis'],
  ['here', { lat: 'x' }, null],
  ['tastes', null, []],
  ['tastes', ['montagne'], []],
  ['onboarded', 'oui', false],
  ['seen', [3], []],
])(
  'une valeur illisible laisse la place à celle d’origine, sans toucher aux autres : %s',
  async (key, broken, original) => {
    expect(await reopen({ ...good, [key]: broken })).toMatchObject({ ...good, [key]: original });
  },
);

it('de la première version, garde la langue, l’apparence et la taille du texte', async () => {
  const state = await reopen(
    { locale: 'ar', appearance: 'system', textScale: 'larger', onboarded: true, tastes: 'perdues' },
    1,
  );
  expect(state).toMatchObject({
    locale: 'ar',
    appearance: 'system',
    textScale: 'larger',
    onboarded: false,
    tastes: [],
  });
});
