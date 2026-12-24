import { type ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { contentProps, useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';

export interface TouchableProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Ce qu'annonce le lecteur d'écran. Obligatoire dès que le contenu n'est pas un texte. */
  label?: string;
  /** Texte écrit par quelqu'un, contenu dans `label` : sa langue choisit la voix du lecteur d'écran. */
  content?: string;
  feedback?: keyof typeof haptics | null;
}

/** Surface sensible : assombrissement léger au contact, retour tactile, zone d'appui jamais sous 44 points. */
export function Touchable({
  children,
  style,
  label,
  content,
  feedback = null,
  onPress,
  disabled,
  accessibilityRole = 'button',
  ...rest
}: TouchableProps) {
  const { direction } = useI18n();
  const press: PressableProps['onPress'] = onPress
    ? (event) => {
        if (feedback) haptics[feedback]();
        onPress(event);
      }
    : undefined;
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      {...(content ? contentProps(content, direction) : null)}
      {...(Platform.OS === 'web' && accessibilityRole === 'link' && press && !disabled ? followOnEnter(press) : null)}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [style, pressed && { opacity: 0.72 }, disabled && { opacity: 0.45 }]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

/** Dans un navigateur, la touche Entrée suit un lien. React Native Web ne le fait que pour les vraies balises <a>. */
const followOnEnter = (press: NonNullable<PressableProps['onPress']>) =>
  ({
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      press(event as never);
    },
  }) as object;
