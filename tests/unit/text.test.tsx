import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';

import { Text } from '@/design-system/components/Text';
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
