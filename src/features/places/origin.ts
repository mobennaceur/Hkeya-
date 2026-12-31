import { useMemo } from 'react';

import { usePreferences } from '@/features/preferences/store';
import { monthOf, today } from '@/lib/days';
import { type Point, type RegionCode, REGIONS } from '@/lib/domain';
import { useClock } from '@/lib/useClock';

import type { Taste } from './rank';
import { TOWNS } from './roads';
import { straight } from './travel';

/** Gouvernorat dont le chef-lieu est le plus proche. `null` si la personne est loin de la Tunisie. */
export function regionNear(point: Point): RegionCode | null {
  const nearest = [...REGIONS].sort((a, b) => straight(point, TOWNS[a]) - straight(point, TOWNS[b]))[0]!;
  return straight(point, TOWNS[nearest]) > 160 ? null : nearest;
}

export interface Origin {
  readonly point: Point;
  readonly region: RegionCode;
  /** Le point vient du téléphone, pas de la liste des gouvernorats. */
  readonly here: boolean;
}

/** D'où l'on part. Le gouvernorat suit toujours la position donnée. */
export function useOrigin(): Origin {
  const region = usePreferences((s) => s.from);
  const here = usePreferences((s) => s.here);
  return useMemo(() => ({ point: here ?? TOWNS[region], region, here: here !== null }), [here, region]);
}

const NONE: ReadonlySet<string> = new Set();

/** Tout ce qui sert à classer les idées pour cette personne, aujourd'hui. */
export function useTaste(visited: ReadonlySet<string> = NONE): Taste & { day: string } {
  const { point } = useOrigin();
  const tastes = usePreferences((s) => s.tastes);
  const day = useClock(today);
  return useMemo(() => ({ from: point, month: monthOf(day), tastes, visited, day }), [day, point, tastes, visited]);
}
