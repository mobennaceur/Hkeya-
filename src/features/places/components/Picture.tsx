import { type ReactNode } from 'react';
import { Image, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { PICTURES } from '@/content/pictures';
import { Sign } from '@/design-system/components';
import { useColors } from '@/design-system/theme';
import { useI18n } from '@/i18n';
import type { Place } from '@/lib/domain';

interface PictureProps {
  place: Place;
  /** Petite version, pour une vignette. */
  small?: boolean;
  /** Nom calligraphié en haut de l'image : corps souhaité et largeur disponible. */
  sign?: { size: number; room: number; top?: number; end?: number };
  /** Une commande occupe le coin du début : si le nom doit y aller, il passe dessous. */
  corner?: boolean;
  /** Bandeau plus large que haut : le cadrage va chercher le sujet, sous le ciel. */
  band?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** Le sujet d'un bandeau, `focus` centièmes sous le haut de l'image, se cale à la même hauteur du cadre. */
const at = (focus: number): ViewStyle => ({ top: `${focus}%`, transform: [{ translateY: `-${focus}%` }] });

/** Image d'un lieu. Son ciel remplit le cadre en attendant qu'elle arrive. */
export function Picture({ place, small, sign, corner, band, style, children }: PictureProps) {
  const colors = useColors();
  const { isRTL } = useI18n();
  const picture = PICTURES[place.id];
  // Le ciel est à droite sur toutes les images. À gauche, un minaret ou une colonne peut l'occuper.
  const turned = isRTL && !picture?.open;
  const top = (sign?.top ?? 8) + (turned && corner ? 44 : 0);
  return (
    <View style={[styles.frame, { backgroundColor: picture?.sky ?? colors.placeholder }, style]}>
      {picture ? (
        <View style={band ? [styles.band, at(picture.focus)] : StyleSheet.absoluteFill}>
          <Image
            source={small ? picture.small : picture.large}
            resizeMode="cover"
            resizeMethod="resize"
            aria-hidden
            accessible={false}
            style={styles.image}
          />
        </View>
      ) : null}
      {picture && sign ? (
        <View pointerEvents="none" style={[styles.sign, { top, [turned ? 'start' : 'end']: sign.end ?? 20 }]}>
          <Sign size={sign.size} room={sign.room} width={picture.width} ink={picture.ink}>
            {place.sign}
          </Sign>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  // Écrites en toutes lettres : sinon l'image garde sa taille d'origine.
  image: { width: '100%', height: '100%' },
  // L'image garde ses proportions de 4 sur 5.
  band: { position: 'absolute', start: 0, end: 0, aspectRatio: 0.8 },
  sign: { position: 'absolute' },
});
