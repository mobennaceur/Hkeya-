import type { Point } from '@/lib/domain';

const RAD = Math.PI / 180;

/** Heure du lever et du coucher du soleil à un endroit, un jour donné. Formule de la NOAA, juste à une ou deux minutes près. */
export function sun(day: string, { lat, lng }: Point): { rise: Date; set: Date } {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const noon = Date.UTC(y, m - 1, d, 12);
  const n = noon / 86_400_000 - 10_957.5; // jours depuis le 1er janvier 2000 à midi
  const J = n - lng / 360;
  const M = (357.5291 + 0.98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = J + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
  const dec = Math.asin(Math.sin(L * RAD) * Math.sin(23.44 * RAD));
  const angle =
    Math.acos((Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec))) /
    RAD;
  const at = (days: number) => new Date((days + 10_957.5) * 86_400_000);
  return { rise: at(transit - angle / 360), set: at(transit + angle / 360) };
}
