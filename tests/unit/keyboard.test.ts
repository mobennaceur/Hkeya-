import { scrollToRead } from '@/design-system/components/keyboard';

// Le clavier est ouvert : la page va de 110 à 520.
const page = { top: 110, bottom: 520 };

describe('le champ où l’on écrit, clavier ouvert', () => {
  it('ne bouge pas s’il se lit déjà', () => {
    expect(scrollToRead(page, { top: 300, bottom: 352 }, false)).toBe(0);
  });

  it('remonte juste au-dessus du clavier s’il est caché', () => {
    const field = { top: 700, bottom: 788 };
    const by = scrollToRead(page, field, false);
    expect(field.bottom - by).toBeLessThan(page.bottom);
    expect(field.top - by).toBeGreaterThan(page.top);
  });

  it('trop haut pour la place qui reste, montre son début quand on le touche et sa fin quand on écrit', () => {
    const field = { top: 400, bottom: 900 };
    expect(field.top - scrollToRead(page, field, false)).toBeGreaterThan(page.top);
    expect(field.bottom - scrollToRead(page, field, true)).toBeLessThan(page.bottom);
  });
});
