import { act, render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';

import { SwitchRow } from '@/design-system/components/Rows';
import { Text } from '@/design-system/components/Text';
import { TextField } from '@/design-system/components/TextField';
import { usePreferences } from '@/features/preferences/store';

const styleOf = (text: string): TextStyle => StyleSheet.flatten(screen.getByText(text).props.style as TextStyle) ?? {};
const ARABIC = 'قرية فوق البحر';
const FRENCH = 'Un village au-dessus de la mer';

const page = (
  <>
    <Text content ownDirection>
      {ARABIC}
    </Text>
    <Text content ownDirection>
      {FRENCH}
    </Text>
    <Text content>دوز</Text>
    <Text content>Douz</Text>
  </>
);

afterEach(() => act(async () => usePreferences.getState().reset()));

describe('texte', () => {
  it('dans une page française, un long texte arabe se lit depuis la droite, et une étiquette reste au bord de la page', async () => {
    usePreferences.getState().set({ locale: 'fr' });
    await render(page);
    expect(styleOf(ARABIC)).toMatchObject({ textAlign: 'end', writingDirection: 'rtl' });
    expect(styleOf(FRENCH)).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
    expect(styleOf('دوز')).toMatchObject({ textAlign: 'start', writingDirection: 'rtl' });
    expect(styleOf('Douz')).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
  });

  it('dans une page arabe, c’est l’inverse', async () => {
    usePreferences.getState().set({ locale: 'ar' });
    await render(page);
    expect(styleOf(ARABIC)).toMatchObject({ textAlign: 'start', writingDirection: 'rtl' });
    expect(styleOf(FRENCH)).toMatchObject({ textAlign: 'end', writingDirection: 'ltr' });
    expect(styleOf('Douz')).toMatchObject({ textAlign: 'start', writingDirection: 'ltr' });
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
  it('dit son état, change d’un geste, et son curseur suit le sens de lecture', async () => {
    const change = jest.fn();
    await render(<SwitchRow title="Gratuit" hint="Sans billet" value={false} onChange={change} />);
    const row = screen.getByRole('switch', { name: 'Gratuit, Sans billet' });
    expect(row).not.toBeChecked();
    await userEvent.press(row);
    expect(change).toHaveBeenCalledWith(true);
    await render(<SwitchRow title="Gratuit" value onChange={change} />);
    expect(screen.getByRole('switch', { name: 'Gratuit' })).toBeChecked();
    // « flex-end » se retourne avec la page ; une marge à gauche ou à droite ne le ferait pas.
    expect(JSON.stringify(screen.toJSON())).toContain('"alignSelf":"flex-end"');
  });
});

it('un lecteur d’écran n’entend qu’une fois le nom d’un champ', async () => {
  await render(<TextField label="Titre" value="" onChangeText={() => undefined} />);
  expect(screen.queryByText('Titre', { includeHiddenElements: false })).toBeNull();
  expect(screen.getByText('Titre', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByLabelText('Titre')).toBeOnTheScreen();
});
