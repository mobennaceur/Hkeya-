import { useMemo } from 'react';

import { useOutings } from '@/features/outings/queries';
import { usePreferences } from '@/features/preferences/store';
import { useSuggestions } from '@/features/suggestions/queries';
import { type Day, daysBetween, today } from '@/lib/days';
import type { Outing, Suggestion } from '@/lib/domain';
import { useClock } from '@/lib/useClock';

export type Notice =
  | { readonly id: string; readonly kind: 'eve' | 'today' | 'after'; readonly day: Day; readonly outing: Outing }
  | {
      readonly id: string;
      readonly kind: 'accepted' | 'declined';
      readonly day: Day;
      readonly suggestion: Suggestion;
    };

/** Au-delà, un avis n'apprend plus rien à personne. */
const KEPT_DAYS = 14;

interface Wanted {
  readonly before: boolean;
  readonly after: boolean;
}

/**
 * Les avis se calculent à partir de ce que la personne a prévu : rien à envoyer, rien à autoriser, et ils marchent sans réseau.
 * La veille et le jour même pour partir à l'heure, le lendemain pour remplir le carnet.
 */
export function noticesOf(
  outings: readonly Outing[],
  suggestions: readonly Suggestion[],
  now: Day,
  { before, after }: Wanted,
): Notice[] {
  const notices: Notice[] = [];
  for (const outing of outings) {
    const days = daysBetween(now, outing.day);
    if (before && days === 1) notices.push({ id: `eve:${outing.id}:${outing.day}`, kind: 'eve', day: now, outing });
    if (before && days === 0) notices.push({ id: `today:${outing.id}:${outing.day}`, kind: 'today', day: now, outing });
    if (after && days < 0 && days >= -KEPT_DAYS && outing.stops.some((s) => s.placeId))
      notices.push({ id: `after:${outing.id}:${outing.day}`, kind: 'after', day: outing.day, outing });
  }
  for (const suggestion of suggestions)
    if (suggestion.status !== 'received')
      notices.push({
        id: `${suggestion.status}:${suggestion.id}`,
        kind: suggestion.status,
        day: suggestion.createdAt.slice(0, 10),
        suggestion,
      });
  return notices.sort((a, b) => b.day.localeCompare(a.day));
}

export function useNotices(): { notices: readonly Notice[]; unread: number; isPending: boolean } {
  const outings = useOutings();
  const suggestions = useSuggestions();
  const before = usePreferences((s) => s.remindBefore);
  const after = usePreferences((s) => s.remindAfter);
  const seen = usePreferences((s) => s.seen);
  const now = useClock(today);
  const notices = useMemo(
    () => noticesOf(outings.data ?? [], suggestions.data ?? [], now, { before, after }),
    [after, before, now, outings.data, suggestions.data],
  );
  return { notices, unread: notices.filter((n) => !seen.includes(n.id)).length, isPending: outings.isPending };
}
