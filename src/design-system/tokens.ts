import { palette as p } from './palette';

/** Rythme de 4 points. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

/**
 * Le rayon dit ce qu'est un objet : un carreau a des angles presque vifs, une feuille qui monte est ronde,
 * une commande est une pastille.
 */
export const radius = { tile: 5, plate: 6, field: 12, card: 16, sheet: 26, pill: 999 } as const;

/** Joint entre deux carreaux d'un mur. */
export const GROUT = 3;

/** Largeur de lecture sur tablette et dans un navigateur. */
export const MAX_WIDTH = 560;

/** Cible tactile minimale (Apple 44 pt, Android 48 dp). */
export const TOUCH = 48;

/** Quatre durées, pas une de plus. Entrée en décélération, sortie en accélération, jamais de rebond. */
export const motion = {
  instant: 100,
  quick: 150,
  base: 200,
  calm: 300,
  enter: [0.16, 1, 0.3, 1],
  exit: [0.7, 0, 0.84, 0],
} as const;

export interface Colors {
  readonly scheme: 'light' | 'night';
  readonly background: string;
  readonly surface: string;
  readonly surfaceSoft: string;
  /** Filet entre deux blocs */
  readonly line: string;
  /** Contour d'une commande : champ, case, pastille */
  readonly control: string;
  readonly text: string;
  readonly textSoft: string;
  readonly textFaint: string;
  /** Commande principale */
  readonly primary: string;
  readonly onPrimary: string;
  /** Bleu Sidi Bou Saïd : identité, sélection, avancement */
  readonly accent: string;
  readonly onAccent: string;
  readonly accentText: string;
  /** Terracotta : la voix, l'enregistrement */
  readonly warm: string;
  /** Terracotta assombri d'un cran, quand un texte blanc est posé dessus */
  readonly warmStrong: string;
  readonly onWarm: string;
  readonly warmText: string;
  readonly success: string;
  readonly danger: string;
  /** Navigation */
  readonly bar: string;
  readonly onBar: string;
  readonly onBarSoft: string;
  /** Carreau encore en terre cuite */
  readonly biscuit: string;
  readonly biscuitLine: string;
  readonly plate: string;
  readonly plateLine: string;
  readonly plateText: string;
  readonly scrim: string;
  readonly toast: string;
  readonly toastLine: string;
  readonly onToast: string;
  readonly shadow: string;
}

export const light: Colors = {
  scheme: 'light',
  background: p.offWhite,
  surface: p.white,
  surfaceSoft: p.sandSoft,
  line: p.sandLine,
  control: p.sandControl,
  text: p.ink,
  textSoft: p.inkSoft,
  textFaint: p.inkFaint,
  primary: p.deep,
  onPrimary: p.offWhite,
  accent: p.blue,
  onAccent: p.white,
  accentText: p.blueText,
  warm: p.terracotta,
  warmStrong: p.terracottaStrong,
  onWarm: p.white,
  warmText: p.terracottaText,
  success: p.oliveText,
  danger: p.danger,
  bar: p.deep,
  onBar: p.offWhite,
  onBarSoft: p.nightSoft,
  biscuit: p.biscuit,
  biscuitLine: p.biscuitLine,
  plate: p.white,
  plateLine: p.blue,
  plateText: p.deep,
  scrim: p.scrim,
  // Bleu profond, comme le lecteur : le filet clair l'en détache.
  toast: p.deep,
  toastLine: p.nightControl,
  onToast: p.offWhite,
  shadow: p.shadow,
};

export const night: Colors = {
  scheme: 'night',
  background: p.night,
  surface: p.nightRaised,
  surfaceSoft: p.nightRaised,
  line: p.nightLine,
  control: p.nightControl,
  text: p.offWhite,
  textSoft: p.nightSoft,
  textFaint: p.nightFaint,
  primary: p.offWhite,
  onPrimary: p.deep,
  accent: p.blueNight,
  onAccent: p.night,
  accentText: p.blueNight,
  warm: p.terracotta,
  warmStrong: p.terracottaStrong,
  onWarm: p.white,
  warmText: p.terracottaNight,
  success: p.oliveNight,
  danger: p.dangerNight,
  bar: p.deep,
  onBar: p.offWhite,
  onBarSoft: p.nightSoft,
  biscuit: p.deepBare,
  biscuitLine: p.deepBareLine,
  plate: p.deep,
  plateLine: p.blueNight,
  plateText: p.offWhite,
  scrim: p.scrimNight,
  toast: p.sand,
  toastLine: p.sand,
  onToast: p.deep,
  shadow: p.shadow,
};

/** Le lecteur est toujours bleu profond : on écoute souvent le soir. */
export const playerColors: Colors = {
  ...night,
  background: p.deep,
  surface: p.deepBare,
  surfaceSoft: p.deepBare,
  line: p.deepBareLine,
  textFaint: p.nightSoft,
  accentText: p.bluePlayer,
  warmText: p.terracottaPlayer,
};

export const fonts = {
  display: 'HkeyaKufi-SemiBold',
  regular: 'ReadexPro-Regular',
  medium: 'ReadexPro-Medium',
  semibold: 'ReadexPro-SemiBold',
} as const;

export interface TypeStyle {
  readonly fontFamily: string;
  readonly fontSize: number;
  /** Interligne latin. L'arabe reçoit davantage d'air, voir `ARABIC_LEADING`. */
  readonly lineHeight: number;
}

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 36, lineHeight: 41 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  item: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24 },
  reading: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 30 },
  body: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 24 },
  label: { fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 22 },
  button: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 20 },
  tab: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16 },
  /** Chiffres posés dans une icône. Jamais une phrase. */
  caption: { fontFamily: fonts.semibold, fontSize: 9.5, lineHeight: 12 },
} as const satisfies Record<string, TypeStyle>;

export type TypeName = keyof typeof type;

/** Les voyelles brèves et les points ont besoin de place au-dessus et au-dessous de la ligne. */
export const ARABIC_LEADING = 1.16;

/** Réglage « Taille du texte », en plus de celui du téléphone. */
export const TEXT_SCALES = { normal: 1, large: 1.15, larger: 1.3 } as const;
export type TextScale = keyof typeof TEXT_SCALES;
