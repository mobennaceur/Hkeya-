import Svg, { G, Path } from 'react-native-svg';

import { useI18n } from '@/i18n';

import { palette } from '../palette';
import { useColors } from '../theme';

import { ARABIC_WORDMARK, MARK, WORDMARK } from './paths';

/** Symbole seul. Sur fond sombre, la bulle passe au blanc cassé ; la lumière de la porte ne change jamais. */
export function Mark({ size }: { size: number }) {
  const { scheme } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60" role="img" aria-label="HKEYA">
      <Path d={MARK.bubble} fill={scheme === 'night' ? palette.offWhite : palette.blue} />
      <Path d={MARK.door} fill={palette.terracotta} />
    </Svg>
  );
}

/** Nom de la marque, dans l'écriture de l'interface. */
export function Wordmark({ height }: { height: number }) {
  const { script } = useI18n();
  const colors = useColors();
  if (script === 'arabic') {
    const { width, ascent, descent, d } = ARABIC_WORDMARK;
    const total = ascent + descent;
    return (
      <Svg
        width={(width / total) * height}
        height={height}
        viewBox={`0 ${-ascent} ${width} ${total}`}
        role="img"
        aria-label="حكاية"
      >
        <Path d={d} fill={colors.primary} />
      </Svg>
    );
  }
  return (
    <Svg
      width={(WORDMARK.width / 100) * height}
      height={height}
      viewBox={`0 0 ${WORDMARK.width} 100`}
      role="img"
      aria-label="HKEYA"
    >
      {WORDMARK.letters.map(({ x, d }) => (
        <G key={x} transform={`translate(${x} 0)`}>
          <Path d={d} fill={colors.primary} fillRule="evenodd" />
        </G>
      ))}
    </Svg>
  );
}
