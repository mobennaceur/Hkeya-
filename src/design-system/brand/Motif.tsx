import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { useI18n } from '@/i18n';

import { MOTIF } from './paths';

interface MotifProps {
  color: string;
  /** Côté d'un carreau. */
  side?: number;
  /** Couleur du fond : le motif s'y perd du côté où commence le texte, et ne passe donc jamais sous une phrase. */
  fade?: string;
}

/** Étoiles et croix en trait fin, derrière la marque ou au bout d'une carte. Le conteneur doit rogner ce qui dépasse. */
export function Motif({ color, side = MOTIF.side, fade }: MotifProps) {
  const { isRTL } = useI18n();
  // Deux motifs sur le même écran : chacun garde son identifiant.
  const id = useId().replace(/\W/g, '');
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id={`motif${id}`}
            width={side}
            height={side}
            patternUnits="userSpaceOnUse"
            viewBox={`0 0 ${MOTIF.side} ${MOTIF.side}`}
          >
            <Path d={MOTIF.star} stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
            <Path d={MOTIF.heart} stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
          </Pattern>
          {fade ? (
            <LinearGradient id={`fondu${id}`} x1={isRTL ? '1' : '0'} x2={isRTL ? '0' : '1'} y1="0" y2="0">
              <Stop offset="0.62" stopColor={fade} />
              <Stop offset="0.86" stopColor={fade} stopOpacity={0} />
            </LinearGradient>
          ) : null}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#motif${id})`} opacity={0.14} />
        {fade ? <Rect width="100%" height="100%" fill={`url(#fondu${id})`} /> : null}
      </Svg>
    </View>
  );
}
