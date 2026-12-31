import * as Location from 'expo-location';

import type { Point } from '@/lib/domain';

/** Position du téléphone, demandée au moment où la personne en a besoin. Elle ne quitte jamais l'appareil. */
export async function whereAmI(): Promise<Point | 'denied'> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return 'denied';
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return 'denied';
  }
}
