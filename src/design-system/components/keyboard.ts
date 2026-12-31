import { Platform } from 'react-native';

/**
 * Faire défiler referme le clavier, sauf dans un navigateur : il fait défiler la page lui-même pour montrer le champ qu'on vient
 * de toucher, et ce défilement refermerait le clavier aussitôt ouvert.
 */
export const dismissOnDrag = Platform.OS === 'web' ? 'none' : 'on-drag';
