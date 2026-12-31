import { LIMITS } from '@/lib/domain';
import { oneLine, tidy } from '@/lib/clean';

import { AppError } from '../errors';
import type { NotebookGateway, OutingsGateway, SuggestionsGateway } from '../ports';

import { type LocalState, type LocalStore, type Space, spaceIn } from './store';

const DAY_MS = 86_400_000;

/**
 * Carnet, sorties et propositions gardés sur l'appareil. Les règles sont celles du serveur : mêmes limites, mêmes nettoyages.
 * `owner` dit de qui est l'espace ; `guard` laisse la démonstration couper le réseau.
 */
export function localGateways(
  store: LocalStore,
  owner: (state: LocalState) => string,
  guard: () => void = () => undefined,
): { notebook: NotebookGateway; outings: OutingsGateway; suggestions: SuggestionsGateway } {
  const read = async <T>(pick: (space: Space) => T): Promise<T> => {
    guard();
    const state = await store.read();
    return pick(spaceIn(state, owner(state)));
  };
  const write = async (change: (space: Space) => void) => {
    guard();
    await store.write((state) => change(spaceIn(state, owner(state))));
  };

  return {
    notebook: {
      saved: () => read((s) => [...s.saved]),
      setSaved: (placeId, on) =>
        write((s) => {
          const others = s.saved.filter((id) => id !== placeId);
          s.saved = on ? [placeId, ...others] : others;
        }),
      visits: () => read((s) => [...s.visits].sort((a, b) => b.day.localeCompare(a.day))),
      saveVisit: (visit) =>
        write((s) => {
          s.visits = [
            { ...visit, note: tidy(visit.note).slice(0, LIMITS.noteMax) },
            ...s.visits.filter((v) => v.placeId !== visit.placeId),
          ];
        }),
      removeVisit: (placeId) =>
        write((s) => {
          s.visits = s.visits.filter((v) => v.placeId !== placeId);
        }),
    },
    outings: {
      list: () => read((s) => [...s.outings].sort((a, b) => a.day.localeCompare(b.day))),
      save: (outing) =>
        write((s) => {
          const others = s.outings.filter((o) => o.id !== outing.id);
          if (others.length >= LIMITS.outingsMax) throw new AppError('tooMany');
          s.outings = [...others, { ...outing, title: oneLine(outing.title), note: tidy(outing.note) }];
        }),
      remove: (id) =>
        write((s) => {
          s.outings = s.outings.filter((o) => o.id !== id);
        }),
    },
    suggestions: {
      mine: () => read((s) => [...s.suggestions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      send: (id, input) =>
        write((s) => {
          if (s.suggestions.some((x) => x.id === id)) return;
          const recent = s.suggestions.filter((x) => Date.now() - Date.parse(x.createdAt) < DAY_MS);
          if (recent.length >= LIMITS.suggestionsPerDay) throw new AppError('dailyLimit');
          s.suggestions.push({
            ...input,
            id,
            name: oneLine(input.name),
            text: tidy(input.text),
            status: 'received',
            createdAt: new Date().toISOString(),
          });
        }),
      withdraw: (id) =>
        write((s) => {
          s.suggestions = s.suggestions.filter((x) => x.id !== id);
        }),
    },
  };
}
