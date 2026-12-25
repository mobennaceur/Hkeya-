import { act, render, screen } from '@testing-library/react-native';
import { I18nManager, Platform, StyleSheet, type TextStyle } from 'react-native';

import { SwitchRow } from '@/design-system/components/Rows';
import { Text } from '@/design-system/components/Text';
import { TextField } from '@/design-system/components/TextField';
import { usePreferences } from '@/features/preferences/store';

const styleOf = (text: string): TextStyle => StyleSheet.flatten(screen.getByText(text).props.style as TextStyle) ?? {};
const ARABIC = 'كان يا ما كان';
const FRENCH = 'Il était une fois';

const page = (
  <>
    <Text content ownDirection>
      {ARABIC}
    </Text>
    <Text content ownDirection>
      {FRENCH}
    </Text>
    <Text content>حكاية</Text>
    <Text content>Hkeya</Text>
  </>
);

afterEach(() => act(async () => usePreferences.getState().reset()));

describe('texte', () => {
  it('dans une page française, un récit arabe se lit depuis la droite, et une étiquette reste au bord de la page', async () => {
    usePreferences.getState().set({ locale: 'fr' });
    await render(page);
    expect(styleOf(ARABIC)).toMatchObject({ textAlign: 'end', writingDirection: 'rtl' });
    expect(styleOf(FRENCH)).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
    expect(styleOf('حكاية')).toMatchObject({ textAlign: 'start', writingDirection: 'rtl' });
    expect(styleOf('Hkeya')).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
  });

  it('dans une page arabe, c’est l’inverse', async () => {
    usePreferences.getState().set({ locale: 'ar' });
    await render(page);
    expect(styleOf(ARABIC)).toMatchObject({ textAlign: 'start', writingDirection: 'rtl' });
    expect(styleOf(FRENCH)).toMatchObject({ textAlign: 'end', writingDirection: 'ltr' });
    expect(styleOf('Hkeya')).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
  });

  it('l’arabe reçoit plus d’interligne, et porte sa langue pour le lecteur d’écran', async () => {
    usePreferences.getState().set({ locale: 'fr' });
    await render(page);
    expect(Number(styleOf(ARABIC).lineHeight)).toBeGreaterThan(Number(styleOf(FRENCH).lineHeight));
    expect(screen.getByText(ARABIC).props.accessibilityLanguage).toMatch(/^ar/);
    expect(screen.getByText(FRENCH).props.accessibilityLanguage).toMatch(/^fr/);
  });
});

describe('interrupteur', () => {
  const flipped = () =>
    JSON.stringify(StyleSheet.flatten(screen.getByLabelText('Suite').props.style) ?? {}).includes('-1');
  const phone = (isRTL: boolean) => Object.defineProperty(I18nManager, 'isRTL', { value: isRTL, configurable: true });
  afterEach(() => phone(false));

  // Android suit déjà le sens de l'écran ; iOS suit celui du téléphone.
  it.each([
    ['ar', false, Platform.OS === 'ios'],
    ['fr', false, false],
    ['fr', true, Platform.OS === 'ios'],
    ['ar', true, false],
  ] as const)('application en %s, téléphone en arabe : %s, retourné : %s', async (locale, arabicPhone, expected) => {
    phone(arabicPhone);
    usePreferences.getState().set({ locale });
    await render(<SwitchRow title="Suite" value onChange={() => undefined} />);
    expect(flipped()).toBe(expected);
  });
});

it('un lecteur d’écran n’entend qu’une fois le nom d’un champ ou d’un interrupteur', async () => {
  await render(
    <>
      <TextField label="Titre" value="" onChangeText={() => undefined} />
      <SwitchRow title="Suite" value onChange={() => undefined} />
    </>,
  );
  for (const name of ['Titre', 'Suite']) {
    expect(screen.queryByText(name, { includeHiddenElements: false })).toBeNull();
    expect(screen.getByText(name, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByLabelText(name)).toBeOnTheScreen();
  }
});
