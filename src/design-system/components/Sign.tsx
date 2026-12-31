import { Text } from 'react-native';

import { palette } from '../palette';
import { fonts } from '../tokens';

interface SignProps {
  children: string;
  /** Corps souhaité, réduit si le nom ne tient pas dans `room`. */
  size: number;
  room: number;
  /** Largeur du nom en cadratins, mesurée à la fabrication. */
  width: number;
  ink: 'light' | 'deep';
}

/** Les points sous le « ب » et la hampe de « الجم » dépassent de la ligne : elle s'élargit, et la marge reprend ce qu'elle a pris. */
const LINE = 1.95;
const SPARE = 0.225;

/** Nom d'un lieu calligraphié sur son image. Un dessin plus qu'un texte : le titre, à côté, dit la même chose à voix haute. */
export function Sign({ children, size, room, width, ink }: SignProps) {
  const fontSize = Math.floor(Math.min(size, room / width));
  return (
    <Text
      aria-hidden
      importantForAccessibility="no"
      allowFontScaling={false}
      numberOfLines={1}
      style={{
        fontFamily: fonts.sign,
        fontSize,
        lineHeight: Math.round(fontSize * LINE),
        marginVertical: -Math.round(fontSize * SPARE),
        color: ink === 'light' ? palette.offWhite : palette.deep,
        writingDirection: 'rtl',
      }}
    >
      {children}
    </Text>
  );
}
