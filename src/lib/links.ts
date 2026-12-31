import { Linking, Platform } from 'react-native';

import type { Place, Point } from '@/lib/domain';

/** Adresse publique de la version web : un lieu partagé depuis le téléphone s'ouvre dans n'importe quel navigateur. */
const SITE = 'https://mobennaceur.github.io/Hkeya-';

export function placeLink(id: string): string {
  if (Platform.OS !== 'web') return `${SITE}/place/${id}`;
  return `${location.origin}${process.env.EXPO_BASE_URL ?? ''}/place/${id}`;
}

const at = ({ lat, lng }: Point) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

export const directions = {
  apple: (to: Point) => `https://maps.apple.com/?daddr=${at(to)}&dirflg=d`,
  google: (to: Point) => `https://www.google.com/maps/dir/?api=1&destination=${at(to)}&travelmode=driving`,
  waze: (to: Point) => `https://waze.com/ul?ll=${at(to)}&navigate=yes`,
} as const;
export type MapApp = keyof typeof directions;

/** Itinéraire de toute la journée : départ, étapes dans l'ordre, retour au point de départ. Google Maps accepte neuf étapes. */
export function dayRoute(home: Point, stops: readonly Point[]): string {
  const points = stops.slice(0, 9).map(at).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${at(home)}&destination=${at(home)}&waypoints=${encodeURIComponent(points)}&travelmode=driving`;
}

/** De vraies photos, faites par des visiteurs : les images de HKEYA sont dessinées. */
export const photosOf = (place: Place) =>
  `https://www.google.com/search?udm=2&q=${encodeURIComponent(`${place.fr.name} Tunisie`)}`;

/** Ouvre une autre application ou un onglet. Rend faux si rien ne sait l'ouvrir. */
export async function openLink(url: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      // Depuis l'écran d'accueil d'un iPhone, `window.open` après une attente serait bloqué : on ouvre tout de suite.
      window.open(url, '_blank', 'noopener');
      return true;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
