import type { Progress } from './domain';

/** Une horloge en avance est ramenée à maintenant : sinon plus aucune écoute ne dépasserait celle-là. Même règle dans la base. */
const bounded = (now: string) => (p: Progress) =>
  p.updatedAt <= now && (p.completedAt ?? '') <= now
    ? p
    : {
        ...p,
        updatedAt: p.updatedAt > now ? now : p.updatedAt,
        completedAt: p.completedAt && p.completedAt > now ? now : p.completedAt,
      };

/** Réunit deux listes d'écoutes : la position la plus récente gagne, un carreau posé le reste, la dernière écoute vient en tête. */
export function mergeProgress(
  list: readonly Progress[],
  entries: readonly Progress[],
  now = new Date().toISOString(),
): Progress[] {
  const merged = new Map(list.map(bounded(now)).map((p) => [p.storyId, p]));
  for (const entry of entries.map(bounded(now))) {
    const known = merged.get(entry.storyId);
    const latest = known && known.updatedAt > entry.updatedAt ? known : entry;
    merged.set(entry.storyId, { ...latest, completedAt: known?.completedAt ?? entry.completedAt });
  }
  return [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
