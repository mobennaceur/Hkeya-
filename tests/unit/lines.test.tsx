import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { Text } from '@/design-system/components/Text';
import { textFrame, ZAIN } from '@/design-system/lines';
import { ARABIC_LEADING, fonts, TEXT_SCALES, type } from '@/design-system/tokens';

/** Hauteurs écrites dans un fichier de police, en cadratins. */
function heights(name: string) {
  const file = readFileSync(join(__dirname, '../../assets/fonts', `${name}.ttf`));
  const table = (tag: string) => {
    for (let at = 12; at < 12 + 16 * file.readUInt16BE(4); at += 16)
      if (file.toString('latin1', at, at + 4) === tag) return file.readUInt32BE(at + 8);
    throw new Error(`table absente : ${tag}`);
  };
  const [head, hhea] = [table('head'), table('hhea')];
  const em = file.readUInt16BE(head + 18);
  return {
    ascent: file.readInt16BE(hhea + 4) / em,
    descent: -file.readInt16BE(hhea + 6) / em,
    lowest: -file.readInt16BE(head + 38) / em,
    highest: file.readInt16BE(head + 42) / em,
  };
}

describe('un accent ou une jambe hors de la ligne', () => {
  it('connaît les vraies mesures de Zain', () => {
    for (const name of [fonts.regular, fonts.bold, fonts.black]) {
      const font = heights(name);
      expect([name, font.ascent, font.descent]).toEqual([name, ZAIN.ascent, ZAIN.descent]);
      expect(font.highest).toBeLessThanOrEqual(ZAIN.highest);
      expect(font.lowest).toBeLessThanOrEqual(ZAIN.lowest);
    }
  });

  it.each(['ios', 'web'] as const)('trouve sa place dans le cadre, sans rien prendre à la page : %s', (os) => {
    for (const { fontSize, lineHeight } of Object.values(type))
      for (const scale of Object.values(TEXT_SCALES))
        for (const leading of [1, ARABIC_LEADING]) {
          const size = fontSize * scale;
          const line = Math.round(lineHeight * scale * leading);
          const frame = textFrame(size, line, os);
          const top = frame.marginTop;
          const bottom = top + frame.paddingTop + line + frame.paddingBottom;
          // Dans la page, le texte n'occupe que sa ligne.
          expect(bottom + frame.marginBottom).toBeCloseTo(line);
          // Un navigateur centre la police dans la ligne. iOS aussi, sauf si la ligne est trop courte : il la pose en bas.
          const spare = (line - size * (ZAIN.ascent + ZAIN.descent)) / 2;
          const baseline =
            top + frame.paddingTop + line - size * ZAIN.descent - (os === 'ios' ? Math.max(0, spare) : spare);
          expect(baseline).toBeCloseTo(line / 2 + (size * (ZAIN.ascent - ZAIN.descent)) / 2);
          expect(baseline - size * ZAIN.highest).toBeGreaterThanOrEqual(top - 0.001);
          expect(baseline + size * ZAIN.lowest).toBeLessThanOrEqual(bottom + 0.001);
        }
  });

  it('n’est coupé sur aucun téléphone, et l’écran garde ses marges', async () => {
    await render(
      <>
        <Text variant="title">Où on va ?</Text>
        <Text variant="title" style={{ marginTop: 10, paddingVertical: 4 }}>
          Tu pars d’où ?
        </Text>
      </>,
    );
    const [plain, spaced] = ['Où on va', 'Tu pars'].map(
      (text) => StyleSheet.flatten(screen.getByText(new RegExp(text)).props.style) as TextStyle,
    );
    if (Platform.OS === 'android')
      return expect([plain!.overflow, plain!.paddingTop, spaced!.marginTop]).toEqual(['visible', undefined, 10]);
    expect(plain!.paddingTop).toBeGreaterThan(9);
    expect(Number(spaced!.marginTop) - Number(plain!.marginTop)).toBeCloseTo(10);
    expect(Number(spaced!.paddingBottom) - Number(plain!.paddingBottom)).toBeCloseTo(4);
  });
});
