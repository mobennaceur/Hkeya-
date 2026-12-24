/**
 * Palette officielle HKEYA, plus les nuances dérivées nécessaires à l'accessibilité.
 * C'est le seul fichier de l'application où une couleur s'écrit.
 */
export const palette = {
  // Les sept couleurs de la charte
  blue: '#287FA5',
  deep: '#173D52',
  offWhite: '#F8F5EF',
  sand: '#E8D9C3',
  terracotta: '#C76D4B',
  olive: '#75836A',
  ink: '#252525',

  // Dérivés : mêmes teintes, assombries pour le texte ou éclaircies pour la nuit
  white: '#FFFFFF',
  blueText: '#1D6584',
  blueNight: '#7DBCD8',
  bluePlayer: '#8AC4DD',
  terracottaStrong: '#B35B3B',
  terracottaText: '#9C4A2C',
  terracottaNight: '#E79B7C',
  terracottaPlayer: '#EDA88B',
  oliveText: '#525E49',
  oliveNight: '#A9B79D',
  danger: '#A3341F',
  dangerNight: '#F0A08C',
  inkSoft: '#575249',
  inkFaint: '#6E675B',
  sandSoft: '#F1E8DA',
  sandLine: '#DBCCB4',
  biscuit: '#EBDFCC',
  biscuitLine: '#D3C1A5',
  night: '#0F2530',
  nightRaised: '#17323F',
  nightLine: '#2C4B5A',
  nightSoft: '#BFCACD',
  nightFaint: '#93A5AC',
  deepBare: '#214B61',
  deepBareLine: '#386479',
  // Contours de commande : 3 pour 1 sur tous les fonds où ils se posent
  sandControl: '#958567',
  nightControl: '#7A9DAE',

  // Voiles et ombre portée
  scrim: 'rgba(15, 37, 48, 0.55)',
  scrimNight: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(15, 37, 48, 0.22)',
} as const;

export type PaletteColor = keyof typeof palette;
