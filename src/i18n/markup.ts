import { Platform } from 'react-native';

import { type Direction, type Script, scriptOf } from './locales';

/** Langue supposée d'un texte écrit par quelqu'un, d'après son écriture. */
export const CONTENT_TAGS: Record<Script, string> = { latin: 'fr-FR', arabic: 'ar-TN' };

/** La langue d'un texte choisit la voix du lecteur d'écran. Le navigateur attend `lang`, le téléphone `accessibilityLanguage`. */
export const languageProps = (tag: string): object =>
  Platform.OS === 'web' ? { lang: tag } : { accessibilityLanguage: tag };

/**
 * Sens de lecture d'un bloc. Le téléphone suit le style `direction` ; dans un navigateur, React Native Web
 * ne retourne `start` et `end` que sous un élément qui porte l'attribut `dir`.
 */
export const directionProps = (direction: Direction): object => (Platform.OS === 'web' ? { dir: direction } : {});

/** Bloc dont l'annonce contient un texte écrit par quelqu'un. Sa langue change la voix, pas la mise en page. */
export const contentProps = (text: string, direction: Direction): object => ({
  ...languageProps(CONTENT_TAGS[scriptOf(text)]),
  ...directionProps(direction),
});
