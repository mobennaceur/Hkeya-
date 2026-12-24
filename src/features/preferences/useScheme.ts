import { useColorScheme } from 'react-native';

import { type Colors, light, night } from '@/design-system/tokens';

import { usePreferences } from './store';

/** Couleurs à appliquer, d'après le réglage « Apparence » et, s'il est suivi, le téléphone. */
export function useScheme(): Colors {
  const appearance = usePreferences((s) => s.appearance);
  const device = useColorScheme();
  return appearance === 'night' || (appearance === 'system' && device === 'dark') ? night : light;
}
