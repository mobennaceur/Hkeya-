import { doorOf } from '@/design-system/door/door';
import { layersAt, paintedCount, resolveTile, seedOf } from '@/design-system/tile/glaze';
import { THEMES } from '@/lib/domain';

describe('carreaux', () => {
  it('chaque thème a neuf carreaux différents, tous dessinés dans leur cadre', () => {
    for (const motif of THEMES) {
      const looks = new Set<string>();
      for (let seed = 0; seed < 9; seed++) {
        const { glaze, pieces } = resolveTile({ motif, seed });
        looks.add(JSON.stringify([glaze, pieces]));
        expect(pieces.length).toBeGreaterThan(5);
        for (const { d } of pieces) expect(d).toMatch(/^M[-\d.\sMLHVAQCZmlhvaqcz,]+$/);
        expect(pieces.map((p) => p.d).join('')).not.toMatch(/NaN|undefined|Infinity/);
      }
      expect({ motif, looks: looks.size }).toEqual({ motif, looks: 9 });
    }
  });

  it('se peint pièce par pièce, et n’est complet qu’à la fin de l’histoire', () => {
    const total = resolveTile({ motif: 'khrafa', seed: 0 }).pieces.length;
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      const count = paintedCount(total, p);
      expect(count).toBeGreaterThanOrEqual(last);
      last = count;
    }
    expect(paintedCount(total, 0)).toBe(0);
    expect(paintedCount(total, 0.999)).toBe(total - 1);
    expect(paintedCount(total, 1)).toBe(total);
    expect(layersAt({ motif: 'khrafa', seed: 0 }, 1).bare).toBe('');
    expect(layersAt({ motif: 'khrafa', seed: 0 }, 0).painted).toEqual([]);
  });

  it('un même identifiant donne le même carreau sur tous les appareils', () => {
    expect(seedOf('demo-elyssa')).toBe(seedOf('demo-elyssa'));
    expect(seedOf('a')).toBe(0xe40c292c);
  });
});

it('48 portes différentes', () => {
  expect(new Set(Array.from({ length: 48 }, (_, i) => JSON.stringify(doorOf(i)))).size).toBe(48);
});
