import { googleOf, eventOf, icsOf } from '@/features/outings/event';
import { breakFor, dayFor, goodStart, planOf, shortest, stopAt } from '@/features/outings/plan';
import { messageOf } from '@/features/outings/share';
import { placeById } from '@/features/places/catalogue';
import { TOWNS } from '@/features/places/roads';
import { i18nFor } from '@/i18n';
import { addDays, isDay, nextSaturday, toClock, today, toMinutes } from '@/lib/days';
import type { Outing } from '@/lib/domain';

const place = (id: string) => placeById(id)!;
const outing = (over: Partial<Outing> = {}): Outing => ({
  id: '11111111-1111-4111-8111-111111111111', title: '', day: '2027-01-02', startsAt: '09:00', from: 'tunis',
  stops: [stopAt(place('zaghouan')), breakFor('Déjeuner', 60), stopAt(place('takrouna'))],
  people: ['Leïla'], pack: [], note: 'Code du portail 1234', updatedAt: '2026-12-31T10:00:00Z', ...over,
}); // prettier-ignore

describe('déroulé', () => {
  it('enchaîne la route, le temps sur place, la pause et le retour', () => {
    const plan = planOf(outing());
    const { hours } = place('zaghouan');
    expect(plan.stops.map((s) => [toClock(s.arrives), s.drive])).toEqual([
      ['10:00', 60],
      [toClock(600 + hours * 60), 0],
      [toClock(600 + hours * 60 + 60 + 50), 50],
    ]);
    expect(plan.returns).toBe(plan.stops[2]!.leaves + plan.backDrive);
    expect(plan.driving).toBe(60 + 50 + plan.backDrive);
    expect(plan.long).toBe(false);
  });

  it('une journée vide reste à la maison, une journée trop longue se signale', () => {
    expect(planOf(outing({ stops: [] }))).toMatchObject({ returns: 540, km: 0, driving: 0, sunset: null, long: false });
    expect(planOf(outing({ stops: [stopAt(place('douz'))] })).long).toBe(true);
  });

  it('une étape dont le lieu a disparu ne casse pas le reste', () => {
    const plan = planOf(outing({ stops: [{ id: 'x', placeId: 'atlantide', label: '', minutes: 30 }, stopAt(place('nabeul'))] }));
    expect(plan.stops[0]).toMatchObject({ place: undefined, drive: 0 });
    expect(plan.stops[1]!.drive).toBeGreaterThan(0);
  }); // prettier-ignore

  it('l’ordre le plus court raccourcit la route et garde chaque pause derrière son lieu', () => {
    const stops = [stopAt(place('kairouan')), breakFor('Déjeuner', 60), stopAt(place('zaghouan')), stopAt(place('takrouna'))];
    const better = shortest({ from: 'tunis', stops });
    expect(planOf(outing({ stops: better })).km).toBeLessThan(planOf(outing({ stops })).km);
    expect(better.map((stop) => stop.id).sort()).toEqual(stops.map((stop) => stop.id).sort());
    const lunch = better.findIndex((stop) => !stop.placeId);
    expect(better[lunch - 1]!.placeId).toBe('kairouan');
    expect(shortest({ from: 'tunis', stops: better })).toEqual(better);
    expect(shortest({ from: 'tunis', stops: [stops[0]!] })).toEqual([stops[0]]);
  }); // prettier-ignore
});

describe('proposer une journée', () => {
  const taste = { from: TOWNS.tunis, month: 4, tastes: [], visited: new Set<string>() };

  it('fait arriver au bon moment', () => {
    expect(goodStart(place('medina-de-tunis'), TOWNS.tunis, '2027-01-02')).toBe('09:00');
    expect(goodStart(place('douz'), TOWNS.tunis, '2027-01-02')).toBe('07:00');
    const evening = toMinutes(goodStart(place('sidi-bou-said'), TOWNS.tunis, '2027-06-21'));
    expect(evening).toBeGreaterThan(toMinutes('13:00'));
    expect(evening % 30).toBe(0);
  });

  it('ajoute un déjeuner et un second lieu, seulement si l’on rentre à une heure raisonnable', () => {
    for (const id of ['zaghouan', 'nabeul', 'sidi-bou-said', 'dougga', 'bizerte', 'kairouan']) {
      const day = dayFor(taste, 'tunis', '2027-04-10', 'Déjeuner', place(id));
      const plan = planOf(day);
      expect(day.stops[0]!.placeId).toBe(id);
      if (day.stops.length > 1) expect(plan.returns).toBeLessThanOrEqual(21 * 60);
      expect(new Set(day.stops.map((stop) => stop.placeId)).size).toBe(day.stops.length);
    }
    expect(planOf(dayFor(taste, 'tunis', '2027-04-10', 'Déjeuner')).long).toBe(false);
  });
});

describe('envoyer et noter', () => {
  it('le programme se lit dans les trois langues, sans les prénoms ni la note', () => {
    const trip = outing({ pack: [{ id: 'a', text: 'Eau', done: false }, { id: 'b', text: 'Chapeau', done: true }] }); // prettier-ignore
    const text = messageOf(trip, i18nFor('fr'));
    expect(text).toContain('Zaghouan, samedi 2 janvier');
    expect(text).toContain('9 h : départ de Tunis');
    expect(text).toContain('10 h : Zaghouan');
    expect(text).toContain('À emporter : Eau');
    expect(text).not.toMatch(/Leïla|1234|Chapeau/);
    expect(messageOf(trip, i18nFor('tn'))).toContain('9:00: نخرجو من تونس');
    expect(messageOf({ ...trip, title: 'La route de l’eau' }, i18nFor('ar'))).toContain('La route de l’eau');
  });

  it('écrit un calendrier que tous les téléphones relisent', () => {
    const event = eventOf(outing({ title: 'Zaghouan, la source ; et après' }), 'Zaghouan', 'Ligne 1\nزغوان '.repeat(12));
    const ics = icsOf(event, new Date('2026-12-31T10:00:00Z'));
    const lines = ics.split('\r\n');
    expect(lines.slice(0, 2)).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0']);
    expect(ics).toContain('DTSTART:20270102T090000');
    expect(ics).toContain('SUMMARY:Zaghouan\\, la source \\; et après');
    expect(ics).toContain('DTSTAMP:20261231T100000Z');
    // La veille à 18 h : quinze heures avant un départ à 9 h.
    expect(ics).toContain('TRIGGER:-PT900M');
    for (const line of lines) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('Ligne 1\\nزغوان');
    expect(unfolded).not.toContain('\uFFFD');
  }); // prettier-ignore

  it('une sortie qui finit après minuit se termine le lendemain', () => {
    const event = eventOf(outing({ startsAt: '20:00' }), 'Zaghouan', '');
    expect(event.end.getTime()).toBeGreaterThan(event.start.getTime());
    expect(event.end.getDate()).toBe(3);
    expect(googleOf(event)).toMatch(/^https:\/\/calendar\.google\.com\/.*dates=20270102T200000%2F20270103T/);
  });
});

describe('jours', () => {
  it('compte les jours sans se tromper aux changements de mois et d’année', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(nextSaturday('2026-12-31')).toBe('2027-01-02');
    expect(nextSaturday('2027-01-02')).toBe('2027-01-02');
    expect(isDay('2027-02-30')).toBe(false);
    expect(isDay(today())).toBe(true);
    expect([toClock(1500), toClock(-30), toMinutes('07:05')]).toEqual(['01:00', '23:30', 425]);
  });
});
