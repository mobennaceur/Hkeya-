import { type Colors, light, night, playerColors, TOUCH } from '@/design-system/tokens';

/** Luminance relative et rapport de contraste, selon WCAG 2.2. */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

type Pair = [ink: keyof Colors, ground: keyof Colors];

/** Tous les couples texte et fond que les composants assemblent réellement. */
const TEXT: Pair[] = [
  ['text', 'background'], ['text', 'surface'], ['text', 'surfaceSoft'], ['textSoft', 'background'], ['textSoft', 'surface'],
  ['textSoft', 'surfaceSoft'], ['textFaint', 'background'], ['textFaint', 'surface'], ['accentText', 'background'],
  ['accentText', 'surfaceSoft'], ['warmText', 'background'], ['warmText', 'surfaceSoft'], ['danger', 'background'], ['danger', 'surface'],
  ['success', 'background'], ['onPrimary', 'primary'], ['onBar', 'bar'], ['onBarSoft', 'bar'], ['plateText', 'plate'], ['onToast', 'toast'], ['onWarm', 'warmStrong'],
]; // prettier-ignore

/** Icônes, contours de commande et grands textes : 3 pour 1. */
const GRAPHICS: Pair[] = [
  ['onWarm', 'warm'], ['warm', 'background'], ['warm', 'bar'], ['accent', 'background'], ['plateLine', 'plate'], ['primary', 'background'],
  ['control', 'background'], ['control', 'surface'],
]; // prettier-ignore

describe.each([
  ['clair', light],
  ['nuit', night],
  ['lecteur', playerColors],
])('contrastes du thème %s', (_name, colors) => {
  it.each(TEXT)('%s sur %s se lit (4,5 pour 1)', (ink, ground) => {
    expect(contrast(colors[ink], colors[ground])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(GRAPHICS)('%s sur %s se distingue (3 pour 1)', (ink, ground) => {
    expect(contrast(colors[ink], colors[ground])).toBeGreaterThanOrEqual(3);
  });
});

it('un message se détache du lecteur, dont il a parfois la couleur', () => {
  for (const theme of [light, night]) {
    const edges = [theme.toast, theme.toastLine].map((color) => contrast(color, playerColors.background));
    expect(Math.max(...edges)).toBeGreaterThanOrEqual(3);
  }
});

it('les cibles tactiles respectent 48 points', () => expect(TOUCH).toBeGreaterThanOrEqual(48));
