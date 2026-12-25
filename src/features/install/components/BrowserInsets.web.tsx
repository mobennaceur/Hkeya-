import { type PropsWithChildren, useEffect, useMemo, useState } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { installed } from '../install';

/**
 * Expo Router laisse les zones sûres à zéro dans un navigateur. Posée sur l'écran d'accueil d'un iPhone, HKEYA descend
 * pourtant jusqu'au bord : sans cette place, les onglets se liraient sous le trait d'accueil. Dans un onglet de Safari, rien
 * à ajouter : ses propres boutons occupent le bas. Le haut est déjà réservé à l'heure.
 */
export function BrowserInsets({ children }: PropsWithChildren) {
  const [bottom, setBottom] = useState(0);
  useEffect(() => {
    // Un élément haut comme la zone sûre : il se redimensionne avec elle, téléphone tourné ou valeur donnée en retard.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;width:1px;height:env(safe-area-inset-bottom)';
    document.body.append(probe);
    const watch = new ResizeObserver(() => setBottom(installed() ? probe.offsetHeight : 0));
    watch.observe(probe);
    return () => {
      watch.disconnect();
      probe.remove();
    };
  }, []);
  // eslint-disable-next-line no-restricted-syntax -- les bords du téléphone, pas une mise en page
  const insets = useMemo(() => ({ top: 0, right: 0, bottom, left: 0 }), [bottom]);
  return <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>;
}
