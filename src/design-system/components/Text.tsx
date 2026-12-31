import { type ComponentProps } from 'react';
import { Platform, Text as RNText, type TextStyle } from 'react-native';

import { usePreferences } from '@/features/preferences/store';
import { CONTENT_TAGS, languageProps, scriptOf, useI18n } from '@/i18n';
import { typeset } from '@/lib/typeset';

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

  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      {...languageProps(lang)}
      style={[
        {
          fontFamily: base.fontFamily,
          fontSize: base.fontSize * scale,
          lineHeight: Math.round(base.lineHeight * scale * leading),
          color: colors[color],
          textAlign: Platform.OS === 'web' ? physical(textAlign, isRTL) : textAlign,
          writingDirection: textIsRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {typeof children === 'string' ? typeset(children) : children}
    </RNText>
  );
}

/** Dans un navigateur, « start » se résoudrait selon le texte et non selon la page : on tranche ici. */
const physical = (align: 'start' | 'center' | 'end', isRTL: boolean) =>
  align === 'center' ? 'center' : (align === 'start') === isRTL ? 'right' : 'left';
