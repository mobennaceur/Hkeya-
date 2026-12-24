import { createContext, type PropsWithChildren, use, useMemo } from 'react';
import { type ImageStyle, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { type Colors, light, playerColors } from './tokens';

const ThemeContext = createContext<Colors>(light);

export const useColors = () => use(ThemeContext);

export function ThemeProvider({ colors, children }: PropsWithChildren<{ colors: Colors }>) {
  return <ThemeContext value={colors}>{children}</ThemeContext>;
}

export const PlayerTheme = ({ children }: PropsWithChildren) => (
  <ThemeProvider colors={playerColors}>{children}</ThemeProvider>
);

type Styles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Styles calculés une seule fois par thème, puis partagés par toutes les instances du composant. */
export function makeStyles<T extends Styles<T>>(build: (colors: Colors) => T) {
  const cache = new WeakMap<Colors, T>();
  return function useStyles(): T {
    const colors = useColors();
    return useMemo(() => {
      let styles = cache.get(colors);
      if (!styles) {
        styles = StyleSheet.create(build(colors)) as T;
        cache.set(colors, styles);
      }
      return styles;
    }, [colors]);
  };
}
