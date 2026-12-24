/**
 * Géométrie des carreaux, dans un carré de 120 unités.
 * Aucune dépendance à React Native : le même code sert à l'application, aux icônes et aux tests.
 */
export const TILE = 120;
const C = TILE / 2;

export type Point = readonly [x: number, y: number];
type Command =
  | readonly ['M' | 'L', Point]
  | readonly ['Q', Point, Point]
  | readonly ['A', number, 0 | 1, 0 | 1, Point]
  | readonly ['Z'];
export type Shape = readonly Command[];

const n = (v: number) => String(Math.round(v * 100) / 100);

/** Coordonnées polaires depuis le centre du carreau. 0° pointe vers le haut, sens horaire. */
export function polar(radius: number, degrees: number): Point {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [C + radius * Math.cos(a), C + radius * Math.sin(a)];
}

export function rotate([x, y]: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180;
  const dx = x - C;
  const dy = y - C;
  return [C + dx * Math.cos(a) - dy * Math.sin(a), C + dx * Math.sin(a) + dy * Math.cos(a)];
}

export function mirror([x, y]: Point): Point {
  return [TILE - x, y];
}

/** Écrit une forme en chemin SVG, après symétrie éventuelle puis rotation autour du centre. */
export function draw(shape: Shape, degrees = 0, flip = false): string {
  const at = (p: Point) => {
    const [x, y] = rotate(flip ? mirror(p) : p, degrees);
    return `${n(x)} ${n(y)}`;
  };
  return shape
    .map((c) => {
      switch (c[0]) {
        case 'Z':
          return 'Z';
        case 'Q':
          return `Q${at(c[1])} ${at(c[2])}`;
        case 'A':
          return `A${n(c[1])} ${n(c[1])} 0 ${c[2]} ${flip ? 1 - c[3] : c[3]} ${at(c[4])}`;
        default:
          return `${c[0]}${at(c[1])}`;
      }
    })
    .join('');
}

export const polygon = (...points: Point[]): Shape => [
  ['M', points[0]!],
  ...points.slice(1).map((p): Command => ['L', p]),
  ['Z'],
];

export const circle = ([x, y]: Point, r: number): Shape => [
  ['M', [x - r, y]],
  ['A', r, 1, 1, [x + r, y]],
  ['A', r, 1, 1, [x - r, y]],
  ['Z'],
];

/** Pétale ou feuille : deux arcs de même rayon entre deux points. */
export const leaf = (from: Point, to: Point, r: number): Shape => [
  ['M', from],
  ['A', r, 0, 1, to],
  ['A', r, 0, 1, from],
  ['Z'],
];

/** Quart de disque posé dans le coin supérieur gauche. */
export const cornerDisc = (r: number): Shape => [['M', [0, 0]], ['L', [r, 0]], ['A', r, 0, 1, [0, r]], ['Z']];

export const cornerRing = (outer: number, inner: number): Shape => [
  ['M', [inner, 0]],
  ['L', [outer, 0]],
  ['A', outer, 0, 1, [0, outer]],
  ['L', [0, inner]],
  ['A', inner, 0, 0, [inner, 0]],
  ['Z'],
];

/** Arche outrepassée, base posée sur `base`, comme les portes de Sidi Bou Saïd. */
export function horseshoe(cx: number, cy: number, r: number, half: number, base: number): Shape {
  const dy = Math.sqrt(r * r - half * half);
  return [
    ['M', [cx - half, base]],
    ['L', [cx - half, cy + dy]],
    ['A', r, 1, 1, [cx + half, cy + dy]],
    ['L', [cx + half, base]],
    ['Z'],
  ];
}

/** Demi-anneau posé sur la ligne `y`, pour les écailles. */
export const dome = (cx: number, y: number, outer: number, inner: number): Shape =>
  inner <= 0
    ? [['M', [cx - outer, y]], ['A', outer, 0, 1, [cx + outer, y]], ['Z']]
    : [
        ['M', [cx - outer, y]],
        ['A', outer, 0, 1, [cx + outer, y]],
        ['L', [cx + inner, y]],
        ['A', inner, 0, 0, [cx - inner, y]],
        ['Z'],
      ];
