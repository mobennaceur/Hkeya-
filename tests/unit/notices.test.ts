import { noticesOf } from '@/features/inbox/notices';
import type { Outing, Suggestion } from '@/lib/domain';

const NOW = '2027-01-10';
const both = { before: true, after: true };
const outing = (id: string, day: string, placeId: string | null = 'douz'): Outing => ({
  id, day, title: id, startsAt: '09:00', from: 'tunis', stops: [{ id: 's', placeId, label: 'x', minutes: 60 }], people: [], pack: [], note: '', updatedAt: '',
}); // prettier-ignore
const suggestion = (status: Suggestion['status']): Suggestion => ({
  id: status, status, name: 'Rimel', region: 'bizerte', kind: 'sea', text: '', createdAt: '2027-01-05T10:00:00Z',
}); // prettier-ignore

describe('avis', () => {
  it('la veille, le jour même et les jours d’après, pas avant ni trop tard', () => {
    const outings = ['2027-01-12', '2027-01-11', NOW, '2027-01-09', '2026-12-20'].map((day) => outing(day, day));
    expect(noticesOf(outings, [], NOW, both).map((n) => n.id)).toEqual([
      'eve:2027-01-11:2027-01-11',
      'today:2027-01-10:2027-01-10',
      'after:2027-01-09:2027-01-09',
    ]);
  });

  it('suit les réglages de la personne', () => {
    const outings = [outing('demain', '2027-01-11'), outing('hier', '2027-01-09')];
    expect(noticesOf(outings, [], NOW, { before: false, after: true }).map((n) => n.kind)).toEqual(['after']);
    expect(noticesOf(outings, [], NOW, { before: true, after: false }).map((n) => n.kind)).toEqual(['eve']);
  });

  it('une sortie déplacée prévient de nouveau, une sortie sans lieu ne demande rien le lendemain', () => {
    const [before] = noticesOf([outing('a', '2027-01-11')], [], NOW, both);
    const [moved] = noticesOf([outing('a', '2027-01-12')], [], '2027-01-11', both);
    expect(moved!.id).not.toBe(before!.id);
    expect(noticesOf([outing('b', '2027-01-09', null)], [], NOW, both)).toEqual([]);
  });

  it('dit la réponse donnée à une proposition, pas son attente', () => {
    const all = (['received', 'accepted', 'declined'] as const).map(suggestion);
    expect(noticesOf([], all, NOW, both).map((n) => n.kind)).toEqual(['accepted', 'declined']);
  });
});
