import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform, type ScrollViewInstance, TextInput } from 'react-native';

import { space } from '../tokens';

/**
 * Faire défiler referme le clavier, sauf dans un navigateur : il fait défiler la page lui-même pour montrer le champ qu'on vient
 * de toucher, et ce défilement refermerait le clavier aussitôt ouvert.
 */
export const dismissOnDrag = Platform.OS === 'web' ? 'none' : 'on-drag';

interface Band {
  readonly top: number;
  readonly bottom: number;
}

/**
 * De combien descendre dans la page pour lire le champ en entier, zéro s'il se lit déjà. Un champ plus haut que la place qui reste
 * montre son début quand on le touche, et sa fin quand on y écrit.
 */
export function scrollToRead(page: Band, field: Band, writing: boolean): number {
  const hidden = field.bottom + space.xl - page.bottom;
  const room = field.top - space.xl - page.top;
  return Math.max(0, writing ? hidden : Math.min(hidden, room));
}

/**
 * Garde le champ où l'on écrit au-dessus du clavier. Sur iPhone, la page se raccourcit quand le clavier s'ouvre, mais ne défile
 * pas jusqu'au champ. Android et les navigateurs le font d'eux-mêmes.
 */
export function useFieldInView() {
  const page = useRef<ScrollViewInstance>(null);
  const reveal = useCallback((writing: boolean) => {
    const frame = page.current;
    const field = TextInput.State.currentlyFocusedInput();
    // Le champ d'une feuille posée par-dessus n'est pas dans cette page.
    if (!frame || !field || !frame.contains(field)) return;
    const by = scrollToRead(frame.getBoundingClientRect(), field.getBoundingClientRect(), writing);
    if (by > 0) frame.scrollTo({ y: frame.scrollTop + by });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const opened = Keyboard.addListener('keyboardDidShow', () => reveal(false));
    return () => opened.remove();
  }, [reveal]);
  return { page, onContentSizeChange: Platform.OS === 'ios' ? () => reveal(true) : undefined };
}
