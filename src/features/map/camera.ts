import type { Point, RegionCode } from '@/lib/domain';

import shape from './shape.json';

/** Carte dessinée par tools/images/carte.py : une unité vaut à peu près un kilomètre. */
const SCALE = 117.6;
const WEST = 7.45;
const NORTH = 37.62;
const KX = Math.cos((34 * Math.PI) / 180) * SCALE;

export const REGION_PATHS = shape.regions as Readonly<Record<RegionCode, string>>;
export const BEYOND = shape.neighbours;
/** Au-delà du dessin, pour un écran large ou très haut : les côtes de Tripoli à Port-Saïd, et d'Alger à Dakhla. */
export const FARTHER =
  'M579 556L741 612L891 754L1146 866L1228 647L1481 570L1611 652L2189 755L2423 748H6000V3000H-2400L-2281 1637L-1986 1138L-1662 847L-1467 473L-1302 215L-1014 273L-790 220L-600 129L-428 96L-218 112V989H579Z';

export interface XY {
  readonly x: number;
  readonly y: number;
}
export interface Size {
  readonly width: number;
  readonly height: number;
}
/** Place prise par ce qui flotte au-dessus de la carte. */
export interface Margins {
  readonly top: number;
  readonly bottom: number;
  readonly side: number;
}
/** Point de la carte au milieu de l'écran, et nombre de points d'écran par unité. */
export interface Camera extends XY {
  readonly k: number;
}

export const project = ({ lat, lng }: Point): XY => ({ x: (lng - WEST) * KX, y: (NORTH - lat) * SCALE });
export const COUNTRY: readonly XY[] = [
  { x: 5, y: 28 },
  { x: shape.size[0]!, y: shape.size[1]! },
];

export const CLOSEST = 26;

/** Cadre qui montre tous ces points, sans les cacher sous la recherche ni sous la barre. */
export function fit(points: readonly XY[], size: Size, { top, bottom, side }: Margins, closest = 7): Camera {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [left, right, up, down] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = { width: Math.max(1, size.width - 2 * side), height: Math.max(1, size.height - top - bottom) };
  const k = Math.min(room.width / Math.max(right - left, 0.01), room.height / Math.max(down - up, 0.01), closest);
  return { x: (left + right) / 2, y: (up + down) / 2 - (top + room.height / 2 - size.height / 2) / k, k };
}

export const toScreen = (p: XY, camera: Camera, size: Size): XY => ({
  x: size.width / 2 + (p.x - camera.x) * camera.k,
  y: size.height / 2 + (p.y - camera.y) * camera.k,
});

/** On ne perd jamais le pays de vue, et on ne s'en éloigne pas plus que le cadre de départ. */
export function hold(camera: Camera, widest: number): Camera {
  const [from, to] = [COUNTRY[0]!, COUNTRY[1]!];
  return {
    k: Math.min(CLOSEST, Math.max(widest, camera.k)),
    x: Math.min(to.x, Math.max(from.x, camera.x)),
    y: Math.min(to.y, Math.max(from.y, camera.y)),
  };
}

/** Change d'échelle en gardant sous le doigt ce qui s'y trouvait. */
export function zoomAt(camera: Camera, factor: number, at: XY, size: Size, widest: number): Camera {
  const k = Math.min(CLOSEST, Math.max(widest, camera.k * factor));
  const [dx, dy] = [at.x - size.width / 2, at.y - size.height / 2];
  return { k, x: camera.x + dx / camera.k - dx / k, y: camera.y + dy / camera.k - dy / k };
}

export const between = (a: Camera, b: Camera, t: number): Camera => {
  // L'échelle se multiplie : à mi-chemin entre 1 et 4, on est à 2.
  const k = a.k * (b.k / a.k) ** t;
  const near = a.k === b.k ? t : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k);
  return { k, x: a.x + (b.x - a.x) * near, y: a.y + (b.y - a.y) * near };
};

export interface Group<T> extends XY {
  readonly items: readonly T[];
}

/** Réunit les repères qui se toucheraient à cette échelle. `alone` ne se mélange jamais : c'est celui qu'on regarde. */
export function cluster<T extends XY & { id: string }>(
  pins: readonly T[],
  k: number,
  gap: number,
  alone?: string | null,
): Group<T>[] {
  const groups: { x: number; y: number; items: T[] }[] = [];
  for (const pin of pins) {
    const near =
      pin.id === alone
        ? undefined
        : groups.find((g) => g.items[0]!.id !== alone && Math.hypot(g.x - pin.x, g.y - pin.y) * k < gap);
    if (!near) {
      groups.push({ x: pin.x, y: pin.y, items: [pin] });
      continue;
    }
    near.items.push(pin);
    near.x = near.items.reduce((sum, p) => sum + p.x, 0) / near.items.length;
    near.y = near.items.reduce((sum, p) => sum + p.y, 0) / near.items.length;
  }
  return groups;
}
