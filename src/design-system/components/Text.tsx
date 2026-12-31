import { type ComponentProps } from 'react';
import { PixelRatio, Platform, StyleSheet, Text as RNText, type TextStyle } from 'react-native';

import { usePreferences } from '@/features/preferences/store';
import { CONTENT_TAGS, languageProps, scriptOf, useI18n } from '@/i18n';
import { typeset } from '@/lib/typeset';

import { textFrame } from '../lines';
import { useColors } from '../theme';
import { ARABIC_LEADING, type Colors, TEXT_SCALES, type as typeScale, type TypeName } from '../tokens';

export type TextColor = Extract<
  keyof Colors,
  | 'title' | 'text' | 'textSoft' | 'textFaint' | 'accentText' | 'warmText' | 'danger' | 'success' | 'onPrimary' | 'onAccent'
  | 'onWarm' | 'onBar' | 'onBarSoft' | 'onGlass' | 'onToast'
>; // prettier-ignore

export interface TextProps extends Omit<ComponentProps<typeof RNText>, 'style'> {
  variant?: TypeName;
  color?: TextColor;
  align?: 'start' | 'center' | 'end';
  /** Texte écrit par quelqu'un : son écriture et son sens peuvent différer de ceux de l'interface. */
  content?: boolean;
  /** Avec `content`, aligne le bloc sur le sens du texte lui-même (long texte à lire). */
  ownDirection?: boolean;
  /** Plafond du réglage « Taille du texte », pour les libellés qui n'ont pas la place de grandir. */
  maxScale?: number;
  style?: TextStyle | (TextStyle | false | undefined)[];
}

/** Android accepte qu'un accent ou une jambe sorte de la ligne, à condition de le demander. */
const WHOLE: TextStyle = { overflow: 'visible' };

const TITLES: ReadonlySet<TypeName> = new Set(['hero', 'display', 'title', 'heading', 'item']);

/** Seul composant de l'application qui écrit du texte. Il règle police, interligne arabe, sens et taille. */
export function Text({
  variant = 'body',
  color = TITLES.has(variant) ? 'title' : 'text',
  align = 'start',
  content,
  ownDirection,
  maxScale = Infinity,
  style,
  children,
  ...rest
}: TextProps) {
  const colors = useColors();
  const { script, isRTL, tag } = useI18n();
  const scale = Math.min(TEXT_SCALES[usePreferences((s) => s.textScale)], maxScale);
  const base = typeScale[variant];

  const written = content && typeof children === 'string' ? scriptOf(children) : script;
  const textIsRTL = written === 'arabic';
  const leading = textIsRTL ? ARABIC_LEADING : 1;
  // « start » suit la mise en page ; un long texte suit sa propre écriture.
  const flip = ownDirection && textIsRTL !== isRTL;
  const textAlign = align === 'center' ? 'center' : flip ? (align === 'start' ? 'end' : 'start') : align;
  const lang = content ? CONTENT_TAGS[written] : tag;
  const fontSize = base.fontSize * scale;
  const lineHeight = Math.round(base.lineHeight * scale * leading);

  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      {...languageProps(lang)}
      style={[
        {
          fontFamily: base.fontFamily,
          fontSize,
          lineHeight,
          color: colors[color],
          textAlign: Platform.OS === 'web' ? physical(textAlign, isRTL) : textAlign,
          writingDirection: textIsRTL ? 'rtl' : 'ltr',
        },
        style,
        // iOS coupe tout ce qui sort du cadre. Un navigateur ne le fait que pour un texte limité en lignes.
        Platform.OS === 'ios' && framed(style, fontSize, lineHeight, 'ios', rest.maxFontSizeMultiplier ?? 1.6),
        Platform.OS === 'web' && rest.numberOfLines !== undefined && framed(style, fontSize, lineHeight, 'web'),
        Platform.OS === 'android' && WHOLE,
      ]}
    >
      {typeof children === 'string' ? typeset(children) : children}
    </RNText>
  );
}

/** Dans un navigateur, « start » se résoudrait selon le texte et non selon la page : on tranche ici. */
const physical = (align: 'start' | 'center' | 'end', isRTL: boolean) =>
  align === 'center' ? 'center' : (align === 'start') === isRTL ? 'right' : 'left';

/** Les marges demandées par l'écran, plus celles du cadre. Le cadre suit la taille du texte choisie dans le téléphone. */
function framed(
  style: TextProps['style'],
  fontSize: number,
  lineHeight: number,
  os: 'ios' | 'web',
  ceiling = 1,
): TextStyle {
  const zoom = Math.min(PixelRatio.getFontScale(), ceiling);
  const frame = textFrame(fontSize * zoom, lineHeight * zoom, os);
  const own: TextStyle = StyleSheet.flatten(style) ?? {};
  const side = (kind: 'margin' | 'padding', edge: 'Top' | 'Bottom') =>
    Number(own[`${kind}${edge}`] ?? own[`${kind}Vertical`] ?? own[kind] ?? 0) + frame[`${kind}${edge}`];
  return {
    paddingTop: side('padding', 'Top'),
    paddingBottom: side('padding', 'Bottom'),
    marginTop: side('margin', 'Top'),
    marginBottom: side('margin', 'Bottom'),
  };
}
