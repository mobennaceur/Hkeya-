import { between, cluster, COUNTRY, fit, hold, project, toScreen, zoomAt } from '@/features/map/camera';
import { PLACES } from '@/features/places/catalogue';

const phone = { width: 390, height: 794 };
const margins = { top: 122, bottom: 100, side: 24 };
const whole = fit(COUNTRY, phone, margins);
const pins = PLACES.map((place) => ({ ...project(place), id: place.id }));

describe('cadre de la carte', () => {
  it('au départ, tous les lieux se voient, entre la recherche et la barre', () => {
    for (const pin of pins) {
      const { x, y } = toScreen(pin, whole, phone);
      expect(x).toBeGreaterThan(margins.side - 1);
      expect(x).toBeLessThan(phone.width - margins.side + 1);
      expect(y).toBeGreaterThan(margins.top - 1);
      expect(y).toBeLessThan(phone.height - margins.bottom + 1);
    }
  });

  it('ce qui est sous le doigt y reste quand on change d’échelle', () => {
    const finger = { x: 300, y: 200 };
    const under = { x: whole.x + (finger.x - 195) / whole.k, y: whole.y + (finger.y - 397) / whole.k };
    const closer = zoomAt(whole, 3, finger, phone, whole.k);
    const after = toScreen(under, closer, phone);
    expect(after.x).toBeCloseTo(finger.x, 5);
    expect(after.y).toBeCloseTo(finger.y, 5);
  });

  it('on ne s’éloigne ni plus que le pays, ni hors du pays', () => {
    expect(hold({ x: -500, y: 5000, k: 0.01 }, whole.k)).toEqual({ x: 5, y: COUNTRY[1]!.y, k: whole.k });
    expect(hold({ x: 100, y: 100, k: 999 }, whole.k).k).toBe(26);
  });

  it('un déplacement part d’un cadre et arrive exactement à l’autre', () => {
    const to = fit(pins.slice(0, 3), phone, margins);
    for (const [t, end] of [[0, whole], [1, to]] as const) {
      const at = between(whole, to, t);
      expect([at.x, at.y, at.k].map((v) => v.toFixed(6))).toEqual([end.x, end.y, end.k].map((v) => v.toFixed(6)));
    }
  }); // prettier-ignore
});

describe('repères', () => {
  it('de loin, ceux qui se toucheraient se réunissent ; de près, chacun a sa place', () => {
    const far = cluster(pins, whole.k, 36);
    expect(far.length).toBeLessThan(pins.length);
    expect(far.flatMap((group) => group.items)).toHaveLength(pins.length);
    for (const a of far)
      for (const b of far) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y) * whole.k).toBeGreaterThan(20);
    expect(cluster(pins, 26, 36)).toHaveLength(pins.length);
  });

  it('celui qu’on regarde ne se cache jamais dans un groupe', () => {
    const groups = cluster(pins, whole.k, 36, 'carthage');
    expect(groups.filter((g) => g.items.some((p) => p.id === 'carthage')).map((g) => g.items.length)).toEqual([1]);
  });
});
