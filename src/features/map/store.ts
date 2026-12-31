import { router } from 'expo-router';
import { create } from 'zustand';

import { NO_FILTER, type PlaceFilters } from '@/features/places/search';
import { holdKeyboard } from '@/lib/holdKeyboard';

interface Browse {
  filters: PlaceFilters;
  view: 'map' | 'list';
  /** Lieu touché sur la carte. */
  picked: string | null;
  /** On arrive ici pour écrire : le clavier s'ouvre tout seul. */
  typing: boolean;
}

/** Ce que l'on cherche survit au passage d'un onglet à l'autre, pas à la fermeture de l'application. */
export const useBrowse = create<Browse>()(() => ({ filters: NO_FILTER, view: 'map', picked: null, typing: false }));

export const setFilters = (patch: Partial<PlaceFilters>) =>
  useBrowse.setState(({ filters }) => ({ filters: { ...filters, ...patch }, picked: null }));

/** Depuis l'accueil ou le carnet : la recherche repart de zéro avec ces seuls réglages. */
export function browse(patch: Partial<PlaceFilters>, view: Browse['view'] = 'list', typing = false) {
  if (typing) holdKeyboard();
  useBrowse.setState({ filters: { ...NO_FILTER, ...patch }, view, typing, picked: null });
  router.navigate('/map');
}
