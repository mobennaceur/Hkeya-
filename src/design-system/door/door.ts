/**
 * Une personne = une porte. Chaque conteur reçoit une porte cloutée unique,
 * comme à Sidi Bou Saïd ou à Kairouan. Carré de 100 unités, sans dépendance à React Native.
 */
import { palette as p } from '../palette.ts';

const LEAVES = [
  { leaf: p.blue, frame: p.sand, stud: p.offWhite },
  { leaf: p.deep, frame: p.sand, stud: p.sand },
  { leaf: p.terracotta, frame: p.deep, stud: p.offWhite },
  { leaf: p.olive, frame: p.sand, stud: p.offWhite },
  { leaf: p.blue, frame: p.deep, stud: p.sand },
  { leaf: p.offWhite, frame: p.blue, stud: p.deep },
  { leaf: p.sand, frame: p.terracotta, stud: p.deep },
  { leaf: p.deep, frame: p.terracotta, stud: p.offWhite },
] as const;

/** Clous de la moitié droite, reflétés à gauche : [écart à l'axe, hauteur, rayon]. */
const STUDS: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [9, 34, 2.3],
    [16, 44, 2.3],
    [9, 54, 2.3],
    [16, 64, 2.3],
    [9, 74, 2.3],
    [16, 84, 2.3],
  ],
  [
    [12, 36, 2],
    [7, 46, 2],
    [17, 46, 2],
    [12, 56, 3.2],
    [7, 66, 2],
    [17, 66, 2],
    [12, 76, 2],
    [12, 86, 2],
  ],
  [
    [8, 40, 2],
    [16, 40, 2],
    [8, 50, 2],
    [16, 50, 2],
    [12, 63, 4],
    [8, 76, 2],
    [16, 76, 2],
    [8, 86, 2],
    [16, 86, 2],
  ],
  [
    [12, 32, 2.6],
    [12, 44, 2.6],
    [12, 56, 2.6],
    [12, 68, 2.6],
    [12, 80, 2.6],
  ],
  [
    [6, 48, 2],
    [11, 41, 2],
    [17, 38, 2],
    [6, 62, 2],
    [11, 69, 2],
    [17, 72, 2],
    [12, 55, 2.8],
    [12, 84, 2.4],
  ],
  [
    [8, 32, 2],
    [14, 38, 2],
    [18, 46, 2],
    [14, 54, 2],
    [8, 60, 2],
    [14, 68, 2],
    [18, 76, 2],
    [14, 84, 2],
  ],
];

const arch = (half: number, top: number, r: number, neck: number) => {
  // Arc outrepassé : le cercle déborde des montants.
  const dy = Math.sqrt(r * r - neck * neck);
  const cy = top + r;
  const f = (v: number) => Math.round(v * 100) / 100;
  return `M${50 - half} 100V${f(cy + dy)}A${r} ${r} 0 1 1 ${50 + half} ${f(cy + dy)}V100Z`;
};

export interface DoorDrawing {
  readonly frame: { d: string; fill: string };
  readonly leaf: { d: string; fill: string };
  readonly studs: { d: string; fill: string };
  readonly seam: { d: string; stroke: string };
}

export function doorOf(seed: number): DoorDrawing {
  const s = Math.abs(Math.trunc(seed));
  const colors = LEAVES[s % LEAVES.length]!;
  const studs = STUDS[Math.floor(s / LEAVES.length) % STUDS.length]!;
  const dot = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
  return {
    frame: { d: arch(36, 2, 38, 36), fill: colors.frame },
    leaf: { d: arch(24, 14, 26, 24), fill: colors.leaf },
    studs: { d: studs.map(([x, y, r]) => dot(50 + x, y, r) + dot(50 - x, y, r)).join(''), fill: colors.stud },
    seam: { d: 'M50 16V100', stroke: colors.frame },
  };
}
