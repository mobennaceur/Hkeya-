import Svg, { G, Path } from 'react-native-svg';

import { useColors } from '../theme';

import { MARK, WORDMARK } from './paths';

/** Symbole seul : la porte et son soleil. Les piliers suivent le thème, le soleil ne change jamais. */
export function Mark({ height, color }: { height: number; color?: string }) {
  const colors = useColors();
  return (
    <Svg
      width={(MARK.width / MARK.height) * height}
      height={height}
      viewBox={`0 0 ${MARK.width} ${MARK.height}`}
      role="img"
      aria-label="HKEYA"
    >
      <Path d={MARK.gate} fill={color ?? colors.title} />
      <Path d={MARK.sun} fill={colors.warm} />
    </Svg>
  );
}

/** Nom complet. Une marque s'écrit de la même façon dans toutes les langues. */
export function Wordmark({ height, color }: { height: number; color?: string }) {
  const colors = useColors();
  return (
    <Svg
      width={(WORDMARK.width / WORDMARK.height) * height}
      height={height}
      viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`}
      role="img"
      aria-label="HKEYA"
    >
      {WORDMARK.letters.map(({ x, d }) => (
        <G key={x} transform={`translate(${x} 0)`}>
          <Path d={d} fill={color ?? colors.title} fillRule="evenodd" />
        </G>
      ))}
      <Path d={WORDMARK.sun} fill={colors.warm} />
    </Svg>
  );
}
