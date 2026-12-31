import { palette as p } from './palette';

/** Rythme de 4 points. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

/** Trois familles d'objets : une image ou une carte, un champ, une commande en pastille. La feuille qui monte est la plus ronde. */
export const radius = { small: 10, field: 14, card: 22, sheet: 28, pill: 999 } as const;

/** Largeur de lecture sur tablette et dans un navigateur. */
export const MAX_WIDTH = 560;

/** Cible tactile minimale (Apple 44 pt, Android 48 dp). */
export const TOUCH = 48;

/** Barre de navigation flottante : sa hauteur, et l'air laissé sous elle quand le téléphone n'en réserve pas. */
export const TAB_BAR = { height: 66, side: 16, bottom: 14 } as const;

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
  /** Sable : surface secondaire */
  readonly surfaceSoft: string;
  /** Filet entre deux blocs */
  readonly line: string;
  /** Contour d'une commande : champ, case */
  readonly control: string;
  /** Titres */
  readonly title: string;
  readonly text: string;
  readonly textSoft: string;
  readonly textFaint: string;
  /** Commande principale */
  readonly primary: string;
  readonly onPrimary: string;
  /** Commande secondaire : sable plein */
  readonly sandButton: string;
  /** Bleu Sidi Bou Saïd : identité, liens, gouvernorats visités */
  readonly accent: string;
  /** Le même bleu, un cran plus soutenu, sous un petit texte clair */
  readonly accentStrong: string;
  readonly onAccent: string;
  readonly accentText: string;
  /** Terracotta : le lieu choisi, le détail actif, ce qui est nouveau */
  readonly warm: string;
  /** Terracotta assombri d'un cran, quand un texte clair est posé dessus */
  readonly warmStrong: string;
  readonly onWarm: string;
  readonly warmText: string;
  readonly success: string;
  readonly danger: string;
  /** Navigation */
  readonly bar: string;
  readonly onBar: string;
  readonly onBarSoft: string;
  /** Emplacement d'une image ou d'un texte qui arrive */
  readonly placeholder: string;
  /** Commande posée sur une image */
  readonly glass: string;
  readonly onGlass: string;
  readonly sea: string;
  readonly land: string;
  readonly landPicked: string;
  readonly landBeyond: string;
  readonly coast: string;
  readonly pin: string;
  readonly onPin: string;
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
  title: p.deep,
  text: p.ink,
  textSoft: p.inkSoft,
  textFaint: p.inkFaint,
  primary: p.deep,
  onPrimary: p.offWhite,
  sandButton: p.sand,
  accent: p.blue,
  accentStrong: p.blueStrong,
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
  placeholder: p.sandPale,
  glass: p.glass,
  onGlass: p.deep,
  sea: p.sea,
  land: p.sand,
  landPicked: p.landPicked,
  landBeyond: p.landBeyond,
  coast: p.offWhite,
  pin: p.deep,
  onPin: p.offWhite,
  scrim: p.scrim,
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
  title: p.offWhite,
  text: p.offWhite,
  textSoft: p.nightSoft,
  textFaint: p.nightFaint,
  primary: p.offWhite,
  onPrimary: p.deep,
  sandButton: p.nightLine,
  accent: p.blueNight,
  accentStrong: p.blueText,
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
  placeholder: p.nightRaised,
  glass: p.glassNight,
  onGlass: p.offWhite,
  sea: p.seaNight,
  land: p.landNight,
  landPicked: p.landNightPicked,
  landBeyond: p.landNightBeyond,
  coast: p.seaNight,
  pin: p.offWhite,
  onPin: p.deep,
  scrim: p.scrimNight,
  toast: p.sand,
  toastLine: p.sand,
  onToast: p.deep,
  shadow: p.shadow,
};

export const fonts = {
  regular: 'Zain-Regular',
  bold: 'Zain-Bold',
  black: 'Zain-Black',
  /** Noms de lieux calligraphiés sur les images. Jamais une phrase. */
  sign: 'ArefRuqaa-Bold',
} as const;

export interface TypeStyle {
  readonly fontFamily: string;
  readonly fontSize: number;
  /** Interligne latin. L'arabe reçoit davantage d'air, voir `ARABIC_LEADING`. */
  readonly lineHeight: number;
}

/** Zain est petite à taille égale : chaque corps est un dixième plus grand que d'habitude. */
export const type = {
  hero: { fontFamily: fonts.black, fontSize: 56, lineHeight: 56 },
  display: { fontFamily: fonts.black, fontSize: 42, lineHeight: 44 },
  title: { fontFamily: fonts.black, fontSize: 36, lineHeight: 38 },
  heading: { fontFamily: fonts.black, fontSize: 26, lineHeight: 30 },
  item: { fontFamily: fonts.black, fontSize: 21, lineHeight: 24 },
  reading: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 28 },
  body: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 25 },
  label: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23 },
  button: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21 },
  smallStrong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  tab: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 16 },
} as const satisfies Record<string, TypeStyle>;

export type TypeName = keyof typeof type;

/** Les voyelles brèves et les points ont besoin de place au-dessus et au-dessous de la ligne. */
export const ARABIC_LEADING = 1.12;

/** Réglage « Taille du texte », en plus de celui du téléphone. */
export const TEXT_SCALES = { normal: 1, large: 1.15, larger: 1.3 } as const;
export type TextScale = keyof typeof TEXT_SCALES;
