import { render, screen } from '@testing-library/react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Screen } from '@/design-system/components/Screen';
import { space, TAB_BAR } from '@/design-system/tokens';

/** Les zones sûres d'un iPhone récent. */
const IPHONE = { top: 62, bottom: 34, left: 0, right: 0 };

/** Marge laissée sous le contenu, par tous les cadres qui l'entourent. */
const roomBelow = () => {
  let room = 0;
  for (let node = screen.getByTestId('contenu').parent; node; node = node.parent) {
    room += Number(StyleSheet.flatten([node.props.style, node.props.contentContainerStyle])?.paddingBottom ?? 0);
  }
  return room;
};
const show = (page: React.ReactElement) =>
  render(<SafeAreaInsetsContext.Provider value={IPHONE}>{page}</SafeAreaInsetsContext.Provider>);
const content = <View testID="contenu" />;

describe('bas de l’écran, sur un téléphone sans bouton', () => {
  it('un écran qui touche le bord laisse la place de la barre du système', async () => {
    await show(<Screen>{content}</Screen>);
    expect(roomBelow()).toBe(IPHONE.bottom + space.xxl);
  });

  it('sous la barre flottante, le dernier contenu peut remonter ; une barre d’action porte déjà la place du système', async () => {
    const { rerender } = await show(
      <BottomTabBarHeightContext.Provider value={98}>
        <Screen>{content}</Screen>
      </BottomTabBarHeightContext.Provider>,
    );
    expect(roomBelow()).toBe(TAB_BAR.height + IPHONE.bottom - space.md + space.xxl);
    await rerender(
      <SafeAreaInsetsContext.Provider value={IPHONE}>
        <Screen footer={<View />}>{content}</Screen>
      </SafeAreaInsetsContext.Provider>,
    );
    expect(roomBelow()).toBe(space.xxl);
  });

  it('une liste qui défile elle-même va jusqu’au bord : aucune marge autour d’elle', async () => {
    await show(<Screen scroll={false}>{content}</Screen>);
    expect(roomBelow()).toBe(0);
  });
});
