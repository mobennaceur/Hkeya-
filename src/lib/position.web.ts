import type { Point } from '@/lib/domain';

/** Position donnée par le navigateur. Elle ne quitte jamais l'appareil. */
export const whereAmI = (): Promise<Point | 'denied'> =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve('denied');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve('denied'),
      { maximumAge: 300_000, timeout: 12_000 },
    );
  });
