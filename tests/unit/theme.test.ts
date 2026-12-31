import { type Colors, light, night, TOUCH } from '@/design-system/tokens';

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
  ['title', 'background'], ['title', 'surface'], ['title', 'surfaceSoft'], ['title', 'sandButton'], ['text', 'background'], ['text', 'surface'],
  ['text', 'surfaceSoft'], ['textSoft', 'background'], ['textSoft', 'surface'], ['textSoft', 'surfaceSoft'], ['textFaint', 'background'],
  ['textFaint', 'surface'], ['textFaint', 'surfaceSoft'], ['accentText', 'background'], ['accentText', 'surface'], ['warmText', 'background'],
  ['warmText', 'surface'], ['danger', 'background'], ['danger', 'surface'], ['success', 'background'], ['success', 'surface'], ['onPrimary', 'primary'],
  ['onBar', 'bar'], ['onBar', 'accentStrong'], ['onBarSoft', 'bar'], ['onPin', 'pin'], ['onToast', 'toast'], ['onWarm', 'warmStrong'], ['title', 'land'],
]; // prettier-ignore

/** Icônes, contours de commande et grands textes : 3 pour 1. */
const GRAPHICS: Pair[] = [
  ['onWarm', 'warm'], ['warm', 'background'], ['warm', 'surface'], ['accent', 'background'], ['accent', 'surface'], ['primary', 'background'],
  ['control', 'background'], ['control', 'surface'], ['pin', 'land'], ['pin', 'sea'],
]; // prettier-ignore

describe.each([
  ['clair', light],
  ['nuit', night],
])('contrastes du thème %s', (_name, colors) => {
  it.each(TEXT)('%s sur %s se lit (4,5 pour 1)', (ink, ground) => {
    expect(contrast(colors[ink], colors[ground])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(GRAPHICS)('%s sur %s se distingue (3 pour 1)', (ink, ground) => {
    expect(contrast(colors[ink], colors[ground])).toBeGreaterThanOrEqual(3);
  });
});

it('les cibles tactiles respectent 48 points', () => expect(TOUCH).toBeGreaterThanOrEqual(48));
