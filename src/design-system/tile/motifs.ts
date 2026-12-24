import {
  circle,
  cornerDisc,
  cornerRing,
  dome,
  draw,
  horseshoe,
  leaf,
  polar,
  polygon,
  type Shape,
  TILE,
} from './geometry.ts';

/** Rôle de couleur dans un carreau : 0 fond, 1 dominante, 2 seconde, 3 accent. */
export type Role = 0 | 1 | 2 | 3;

/** Une pièce émaillée. `ring` donne l'ordre de pose, du centre vers les bords. */
export interface Piece {
  readonly d: string;
  readonly role: Role;
  readonly ring: number;
}

type Add = (shape: Shape, role: Role, ring: number, degrees?: number, flip?: boolean) => void;

const QUARTERS = [0, 90, 180, 270] as const;
const EIGHTHS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/** Construit un motif. `v` (0 à 2) choisit une variante discrète, pour que deux histoires d'un même thème se ressemblent sans se confondre. */
type Motif = (add: Add, v: number) => void;

/** Contes : l'étoile à huit branches. */
const khatim: Motif = (add, v) => {
  const R = 27;
  const r = R * 0.7654;
  const star = polygon(...EIGHTHS.flatMap((a) => [polar(R, a), polar(r, a + 22.5)]));
  add(star, 3, 0);
  add(circle([60, 60], v === 1 ? 11 : 8), v === 2 ? 2 : 0, 1);
  for (const a of EIGHTHS) add(polygon(polar(R, 0), polar(47, 22.5), polar(R, 45), polar(r, 22.5)), 1, 2, a);
  for (const a of QUARTERS) add(polygon(polar(31, 0), polar(49, 19), [72, 0], [48, 0], polar(49, -19)), 2, 3, a);
  for (const a of QUARTERS) add(cornerDisc(v === 0 ? 24 : 27), 1, 4, a);
  for (const a of QUARTERS) add(cornerDisc(v === 0 ? 11 : 14), 3, 5, a);
};

/** Souvenirs : la rosace à huit pétales. */
const rosace: Motif = (add, v) => {
  add(circle([60, 60], 8), 3, 0);
  for (const a of QUARTERS) add(leaf(polar(11, 0), polar(55, 0), v === 2 ? 27 : 31), 1, 1, a);
  for (const a of QUARTERS) add(leaf(polar(11, 45), polar(55, 45), v === 2 ? 27 : 31), 2, 2, a);
  for (const a of EIGHTHS) add(circle(polar(v === 1 ? 44 : 41, 22.5), v === 1 ? 5 : 4), 3, 3, a);
  for (const a of QUARTERS) add(cornerDisc(15), v === 1 ? 2 : 1, 4, a);
};

/** Le quartier : quatre portes ouvertes sur une place. */
const arches: Motif = (add, v) => {
  add(polygon(polar(9, 0), polar(9, 90), polar(9, 180), polar(9, 270)), 3, 0);
  for (const a of QUARTERS) add(leaf(polar(11, 45), polar(33, 45), 14), 2, 1, a);
  for (const a of QUARTERS) add(horseshoe(60, 94, 17.5, 15, TILE), 1, 2, a);
  for (const a of QUARTERS) add(horseshoe(60, 98.5, 9.6, 8, TILE), v === 1 ? 0 : 3, 3, a);
  for (const a of QUARTERS) add(cornerRing(33, v === 2 ? 24 : 21), 2, 4, a);
  for (const a of QUARTERS) add(cornerDisc(11), v === 1 ? 3 : 1, 5, a);
};

/** Cuisine : quatre rameaux d'olivier. */
const olivier: Motif = (add, v) => {
  add(circle([60, 60], 7), 3, 0);
  for (const a of QUARTERS) add(leaf([64, 56], [111, 9], 40), 1, 1, a);
  for (const a of QUARTERS) add(leaf([72, 47], [68, 8], 26), 2, 2, a);
  for (const a of QUARTERS) add(leaf([73, 48], [112, 52], 26), 2, 2, a);
  for (const a of QUARTERS) add(circle([60, v === 1 ? 32 : 30], v === 2 ? 6.5 : 5.2), 3, 3, a);
  for (const a of QUARTERS) add(polygon([60, -9], [69, 0], [60, 9], [51, 0]), 1, 4, a);
};

/** La mer : des écailles, rang après rang, du large vers le rivage. */
const ecailles: Motif = (add, v) => {
  const r = 20;
  for (let row = 5; row >= 0; row--) {
    const y = r * (row + 1);
    const start = row % 2 === 0 ? 20 : 0;
    for (let x = start; x <= TILE; x += 40) {
      add(clipDome(x, y, r, 12.5), row === (v + 1) * 2 - 1 ? 2 : 1, 5 - row);
      add(clipDome(x, y, 6.2, 0), v === 2 && row % 2 ? 2 : 3, 5 - row);
    }
  }
};

/** Coupe les demi-écailles au bord du carreau pour que les carreaux se raccordent. */
function clipDome(cx: number, y: number, outer: number, inner: number): Shape {
  if (cx > 0 && cx < TILE) return dome(cx, y, outer, inner);
  const s = cx === 0 ? 1 : -1;
  const sweep = cx === 0 ? 1 : 0;
  return inner <= 0
    ? [['M', [cx, y - outer]], ['A', outer, 0, sweep, [cx + s * outer, y]], ['L', [cx, y]], ['Z']]
    : [
        ['M', [cx, y - outer]],
        ['A', outer, 0, sweep, [cx + s * outer, y]],
        ['L', [cx + s * inner, y]],
        ['A', inner, 0, (1 - sweep) as 0 | 1, [cx, y - inner]],
        ['Z'],
      ];
}

/** Loin du pays : la rose des vents. */
const boussole: Motif = (add, v) => {
  const b = v === 1 ? 11 : 9.5;
  for (const a of QUARTERS) add(polygon([60, 60], [60, 4], [60 + b, 60 - b]), 1, 0, a);
  for (const a of QUARTERS) add(polygon([60, 60], [60, 4], [60 - b, 60 - b]), 2, 1, a);
  for (const a of QUARTERS) {
    add(polygon([60 + b, 60 - b], [66, 30], [91, 29]), 3, 2, a);
    add(polygon([60 + b, 60 - b], [90, 54], [91, 29]), v === 2 ? 3 : 1, 3, a);
  }
  for (const a of QUARTERS) add(cornerRing(26, 18), 2, 4, a);
  for (const a of QUARTERS) add(cornerDisc(9), 3, 5, a);
};

/** Légendes : la patte de lion des céramiques de Qallaline. */
const lion: Motif = (add, v) => {
  add(circle([60, 60], 9), 3, 0);
  for (const a of QUARTERS) add(leaf(polar(13, 0), polar(41, 0), 18), 2, 1, a);
  for (const a of QUARTERS) {
    add(polygon([66, 54], [85, 29], [91, 35]), 1, 1, a);
    add(circle([89, 31], 12.5), 1, 2, a);
    add(circle([104, 38], 8.5), 1, 3, a);
    add(circle([82, 16], 8.5), 1, 3, a);
    add(circle([89, 31], v === 1 ? 6.5 : 4.6), 3, 4, a);
  }
  for (const a of QUARTERS) add(circle([60, 8.5], v === 2 ? 5.5 : 4.2), 3, 4, a);
  for (const a of QUARTERS) add(cornerDisc(9), 2, 5, a);
};

/** Pour rire : les losanges du margoum. */
const margoum: Motif = (add, v) => {
  for (const a of QUARTERS) add(polygon([60, 60], polar(15, 0), polar(15, 90)), a % 180 === 0 ? 3 : 2, 0, a);
  const side = (outer: number, inner: number) =>
    polygon(polar(outer, 0), polar(outer, 90), polar(inner, 90), polar(inner, 0));
  for (const a of QUARTERS) add(side(33, 23), 1, 1, a);
  for (const a of QUARTERS) add(side(v === 1 ? 54 : 52, v === 1 ? 45 : 42), 2, 2, a);
  for (const a of QUARTERS) {
    const t = v === 2 ? 20 : 26;
    add(polygon([0, 0], [t, 0], [0, t]), 1, 3, a);
    add(polygon([t + 4, 0], [t + 18, 0], [t + 4, 14]), 3, 4, a);
    add(polygon([0, t + 4], [0, t + 18], [14, t + 4]), 3, 4, a);
  }
};

/** Football : octogones et cabochons, comme un ballon posé sur le carrelage de la maison. */
const octogone: Motif = (add, v) => {
  const o = (radius: number, a: number) => polar(radius, a + 22.5);
  for (const a of EIGHTHS) add(polygon([60, 60], o(20, -45), o(20, 0)), a % 90 === 0 ? 3 : 2, 0, a);
  for (const a of EIGHTHS)
    add(polygon(o(24, -45), o(24, 0), o(47, 0), o(47, -45)), a % 90 === 0 ? 1 : 2, a % 90 === 0 ? 1 : 2, a);
  for (const a of QUARTERS) add(polygon([0, 0], [v === 1 ? 26 : 30, 0], [0, v === 1 ? 26 : 30]), 1, 3, a);
  for (const a of QUARTERS) add(polygon([0, 0], [13, 0], [0, 13]), 3, 4, a);
  if (v === 2) for (const a of QUARTERS) add(polygon([53, 0], [67, 0], [60, 8]), 3, 4, a);
};

export const MOTIFS = {
  khrafa: khatim,
  dhikra: rosace,
  houma: arches,
  koujina: olivier,
  bhar: ecailles,
  ghorba: boussole,
  ousoura: lion,
  dohk: margoum,
  koura: octogone,
} as const satisfies Record<string, Motif>;

export type MotifName = keyof typeof MOTIFS;

const cache = new Map<string, readonly Piece[]>();

/** Pièces d'un motif, triées dans l'ordre de pose (centre, puis bords, dans le sens horaire). */
export function piecesOf(motif: MotifName, variant: number): readonly Piece[] {
  const v = ((variant % 3) + 3) % 3;
  const key = `${motif}/${v}`;
  let pieces = cache.get(key);
  if (!pieces) {
    const list: Piece[] = [];
    MOTIFS[motif](
      (shape, role, ring, degrees = 0, flip = false) => list.push({ d: draw(shape, degrees, flip), role, ring }),
      v,
    );
    pieces = list
      .map((p, i) => [p, i] as const)
      .sort((a, b) => a[0].ring - b[0].ring || a[1] - b[1])
      .map(([p]) => p);
    cache.set(key, pieces);
  }
  return pieces;
}
