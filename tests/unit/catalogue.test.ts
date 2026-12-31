import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { PICTURES } from '@/content/pictures';
import { PLACES } from '@/content/places';
import { icons } from '@/design-system/icons/paths';
import { project, REGION_PATHS } from '@/features/map/camera';
import { placeById, placesFor, placesIn, placesOf } from '@/features/places/catalogue';
import { around, ideaOf, ranked, score, type Taste } from '@/features/places/rank';
import { ACCESS, COLUMNS, NEAR, TOWNS } from '@/features/places/roads';
import { NO_FILTER, searchPlaces } from '@/features/places/search';
import { sun } from '@/features/places/sun';
import { road, straight } from '@/features/places/travel';
import { scriptOf } from '@/i18n/locales';
import { KINDS, type Point, REGIONS } from '@/lib/domain';

/** Distance d'un point au contour d'un gouvernorat, en kilomètres ; zéro à l'intérieur. */
function outside(point: Point, path: string): number {
  const p = project(point);
  let inside = false;
  let nearest = Infinity;
  for (const ring of path.split('Z').filter(Boolean)) {
    const points = ring
      .slice(1)
      .split('L')
      .map((pair) => pair.split(' ').map(Number) as [number, number]);
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length]!;
      if (y1 > p.y !== y2 > p.y && p.x < ((x2 - x1) * (p.y - y1)) / (y2 - y1) + x1) inside = !inside;
      const t = Math.min(
        1,
        Math.max(0, ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2 || 1)),
      );
      nearest = Math.min(nearest, Math.hypot(p.x - x1 - t * (x2 - x1), p.y - y1 - t * (y2 - y1)));
    });
  }
  return inside ? 0 : nearest;
}

describe('lieux', () => {
  it('trente et un lieux, au moins un par gouvernorat, au moins trois par envie', () => {
    expect(PLACES).toHaveLength(31);
    expect(new Set(PLACES.map((place) => place.id)).size).toBe(31);
    for (const region of REGIONS) expect({ region, count: placesIn(region).length }).not.toEqual({ region, count: 0 });
    for (const kind of KINDS) expect(placesFor(kind).length).toBeGreaterThanOrEqual(3);
  });

  it.each(PLACES.map((place) => [place.id, place] as const))('%s : posé dans son gouvernorat, complet dans les trois langues', (_id, place) => {
    // Les contours sont simplifiés : une plage ou une île peut tomber à deux ou trois kilomètres du trait.
    expect(outside(place, REGION_PATHS[place.region])).toBeLessThan(4);
    for (const [code, text] of [['fr', place.fr], ['ar', place.ar], ['tn', place.tn]] as const) {
      expect(text.todo).toHaveLength(3);
      for (const line of [text.name, text.hook, text.about, text.tip, ...text.todo]) {
        expect({ line, script: scriptOf(line) }).toEqual({ line, script: code === 'fr' ? 'latin' : 'arabic' });
        expect(line).toBe(line.trim());
        expect(line).not.toMatch(/ {2}|\.\.|[—–]/);
      }
      expect(text.name.length).toBeLessThanOrEqual(30);
      expect(text.hook.length).toBeLessThanOrEqual(74);
      expect(text.about.length).toBeLessThanOrEqual(290);
      expect(text.hook).toMatch(/[.!]$/);
    }
    expect(place.months.length).toBeGreaterThanOrEqual(5);
    expect([...place.months].sort((a, b) => a - b)).toEqual(place.months);
    expect(place.hours).toBeGreaterThanOrEqual(1);
    expect(icons).toHaveProperty(place.kinds[0]!);
  }); // prettier-ignore

  it('chaque lieu a son image, en deux tailles', () => {
    expect(Object.keys(PICTURES).sort()).toEqual(PLACES.map((place) => place.id).sort());
    const folder = join(__dirname, '../../assets/places');
    for (const { id } of PLACES)
      expect([id, existsSync(join(folder, `${id}.webp`)), existsSync(join(folder, 'small', `${id}.webp`))]).toEqual([id, true, true]);
    for (const picture of Object.values(PICTURES)) expect(picture!.sky).toMatch(/^#[0-9A-F]{6}$/);
  }); // prettier-ignore

  it('un identifiant inconnu ne fait rien tomber', () => {
    expect(placeById('atlantide')).toBeUndefined();
    expect(placeById(null)).toBeUndefined();
    expect(placesOf(['douz', 'atlantide', 'djerba']).map((place) => place.id)).toEqual(['douz', 'djerba']);
  });
});

describe('routes', () => {
  it('le tableau couvre chaque lieu depuis chaque chef-lieu', () => {
    expect([...COLUMNS].sort()).toEqual(PLACES.map((place) => place.id).sort());
    for (const region of REGIONS)
      for (const row of ACCESS[region]) {
        const values = row.split(' ').map(Number);
        expect(values).toHaveLength(COLUMNS.length);
        expect(values.every((v) => v >= 0)).toBe(true);
      }
    for (const pair of Object.keys(NEAR))
      expect(
        pair
          .split(' ')
          .map((id) => placeById(id)?.id)
          .join(' '),
      ).toBe(pair);
  });

  it('donne des temps qu’un conducteur reconnaît', () => {
    const from = (region: keyof typeof TOWNS, id: string) => road(TOWNS[region], placeById(id)!).minutes;
    expect(from('tunis', 'zaghouan')).toBe(60);
    expect(from('tunis', 'el-jem')).toBe(150);
    expect(from('sousse', 'el-jem')).toBe(55);
    expect(from('sfax', 'kerkennah')).toBe(140);
    expect(from('tozeur', 'chebika')).toBe(55);
  });

  it('va dans les deux sens, ne descend jamais sous la ligne droite, et vaut zéro sur place', () => {
    for (const a of PLACES) {
      expect(road(a, a)).toEqual({ km: 0, minutes: 0 });
      for (const b of PLACES) {
        if (a === b) continue;
        const leg = road(a, b);
        expect(Number.isFinite(leg.minutes)).toBe(true);
        expect(leg.km + 5).toBeGreaterThanOrEqual(straight(a, b));
        expect(road(b, a)).toEqual(leg);
        // Personne ne roule à plus de cent dix de moyenne.
        expect(straight(a, b) / (leg.minutes / 60)).toBeLessThan(110);
      }
    }
  });

  it('part aussi d’un point quelconque', () => {
    const marsa = { lat: 36.878, lng: 10.325 };
    expect(road(marsa, placeById('sidi-bou-said')!).minutes).toBeLessThanOrEqual(15);
    const douz = road(marsa, placeById('douz')!).minutes;
    expect(Math.abs(douz - road(TOWNS.tunis, placeById('douz')!).minutes)).toBeLessThan(60);
  });
});

describe('soleil', () => {
  /** Minutes depuis minuit à Tunis (UTC+1 toute l'année). */
  const minutes = (date: Date) => ((date.getUTCHours() + 1) * 60 + date.getUTCMinutes()) % 1440;
  it.each([
    ['2026-12-21', 7 * 60 + 27, 17 * 60 + 7],
    ['2026-06-21', 5 * 60, 19 * 60 + 41],
    ['2026-03-20', 6 * 60 + 19, 18 * 60 + 26],
  ])('à Tunis, le %s', (day, rise, set) => {
    const { rise: up, set: down } = sun(day, TOWNS.tunis);
    expect(Math.abs(minutes(up) - rise)).toBeLessThanOrEqual(4);
    expect(Math.abs(minutes(down) - set)).toBeLessThanOrEqual(4);
  });
});

describe('chercher', () => {
  const find = (patch: Partial<typeof NO_FILTER>, month = 1) =>
    searchPlaces({ ...NO_FILTER, ...patch }, TOWNS.tunis, month).map((place) => place.id);

  it.each([
    ['jem', 'el-jem'],
    ['الجم', 'el-jem'],
    ['harissa', 'nabeul'],
    ['TOZEUR', 'tozeur'],
    ['قرقنة', 'kerkennah'],
    ['flamants', 'ichkeul'],
  ])('« %s » trouve %s', (q, id) => {
    expect(find({ q })).toContain(id);
  });

  it('le nom passe avant une simple mention', () => {
    expect(find({ q: 'tunis' })[0]).toBe('medina-de-tunis');
    expect(find({ q: 'kairouan' })[0]).toBe('kairouan');
  });

  it('les réglages se cumulent, et le plus proche vient en tête', () => {
    expect(find({ within: 60, free: true, kids: true }).every((id) => {
      const place = placeById(id)!;
      return place.paid === false && place.kids && road(TOWNS.tunis, place).minutes <= 60;
    })).toBe(true); // prettier-ignore
    expect(find({ region: 'tozeur' }).sort()).toEqual(placesIn('tozeur').map((place) => place.id).sort()); // prettier-ignore
    expect(find({ kinds: ['desert', 'craft'] }).length).toBe(
      new Set([...placesFor('desert'), ...placesFor('craft')]).size,
    );
    expect(find({ season: true }, 8).every((id) => placeById(id)!.months.includes(8))).toBe(true);
    const times = find({}).map((id) => road(TOWNS.tunis, placeById(id)!).minutes);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(find({ q: 'introuvable' })).toEqual([]);
  });
});

describe('proposer', () => {
  const taste = (over: Partial<Taste> = {}): Taste => ({
    from: TOWNS.tunis, month: 4, tastes: [], visited: new Set(), ...over,
  }); // prettier-ignore

  it('l’idée du jour ne bouge pas de la journée, et change d’un jour à l’autre', () => {
    const days = Array.from({ length: 14 }, (_, i) => `2027-04-${String(i + 1).padStart(2, '0')}`);
    const ideas = days.map((day) => ideaOf(day, taste()).id);
    expect(ideas).toEqual(days.map((day) => ideaOf(day, taste()).id));
    expect(new Set(ideas).size).toBe(7);
    for (let i = 1; i < ideas.length; i++) expect(ideas[i]).not.toBe(ideas[i - 1]);
  });

  it('une envie, la bonne saison et la proximité font monter ; déjà visité fait descendre', () => {
    const douz = placeById('douz')!;
    expect(score(douz, taste({ tastes: ['desert'] }))).toBeGreaterThan(score(douz, taste({ tastes: ['sea'] })));
    expect(score(douz, taste({ month: 12 }))).toBeGreaterThan(score(douz, taste({ month: 7 })));
    expect(score(douz, taste({ from: TOWNS.kebili }))).toBeGreaterThan(score(douz, taste()));
    expect(score(douz, taste({ visited: new Set(['douz']) }))).toBeLessThan(score(douz, taste()));
    expect(ranked(taste({ from: TOWNS.tozeur, tastes: ['desert'] }))[0]!.kinds).toContain('desert');
  });

  it('les voisins d’un lieu sont vraiment proches', () => {
    const near = around(placeById('sidi-bou-said')!);
    expect(near[0]!.place.id).toBe('carthage');
    expect(near.every(({ minutes }) => minutes <= 75)).toBe(true);
  });
});
