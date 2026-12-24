import { palette as p } from '../palette.ts';

import { type MotifName, piecesOf, type Role } from './motifs.ts';

/** Quatre émaux : fond, dominante, seconde, accent. */
export type Glaze = readonly [ground: string, main: string, second: string, accent: string];

/** Trois cuissons par thème, pour qu'un thème se reconnaisse à sa couleur autant qu'à son motif. */
const GLAZES: Record<MotifName, readonly [Glaze, Glaze, Glaze]> = {
  khrafa: [
    [p.offWhite, p.blue, p.deep, p.terracotta],
    [p.deep, p.sand, p.blue, p.terracotta],
    [p.blue, p.offWhite, p.deep, p.sand],
  ],
  dhikra: [
    [p.terracotta, p.offWhite, p.sand, p.deep],
    [p.offWhite, p.terracotta, p.deep, p.sand],
    [p.sand, p.terracotta, p.offWhite, p.deep],
  ],
  houma: [
    [p.sand, p.blue, p.offWhite, p.terracotta],
    [p.offWhite, p.deep, p.sand, p.terracotta],
    [p.blue, p.offWhite, p.deep, p.terracotta],
  ],
  koujina: [
    [p.offWhite, p.olive, p.sand, p.terracotta],
    [p.olive, p.offWhite, p.sand, p.deep],
    [p.sand, p.olive, p.offWhite, p.terracotta],
  ],
  bhar: [
    [p.offWhite, p.blue, p.deep, p.sand],
    [p.blue, p.offWhite, p.sand, p.deep],
    [p.deep, p.blue, p.sand, p.offWhite],
  ],
  ghorba: [
    [p.deep, p.offWhite, p.blue, p.terracotta],
    [p.sand, p.deep, p.blue, p.terracotta],
    [p.offWhite, p.deep, p.sand, p.terracotta],
  ],
  ousoura: [
    [p.blue, p.offWhite, p.sand, p.deep],
    [p.offWhite, p.blue, p.olive, p.terracotta],
    [p.deep, p.offWhite, p.terracotta, p.sand],
  ],
  dohk: [
    [p.sand, p.terracotta, p.deep, p.offWhite],
    [p.offWhite, p.terracotta, p.blue, p.deep],
    [p.terracotta, p.sand, p.deep, p.offWhite],
  ],
  koura: [
    [p.offWhite, p.deep, p.olive, p.terracotta],
    [p.olive, p.offWhite, p.deep, p.sand],
    [p.sand, p.deep, p.offWhite, p.terracotta],
  ],
};

export interface TileSpec {
  readonly motif: MotifName;
  readonly seed: number;
}

/** Même graine, même carreau, sur tous les appareils. */
export function resolveTile({ motif, seed }: TileSpec) {
  const s = Math.abs(Math.trunc(seed));
  return { glaze: GLAZES[motif][s % 3]!, pieces: piecesOf(motif, Math.floor(s / 3) % 3) };
}

/** Une couche = toutes les pièces d'un même émail, fondues en un seul chemin : 3 chemins à dessiner au lieu de 40. */
export interface Layer {
  readonly role: Role;
  readonly d: string;
}

/** Sépare les pièces déjà émaillées des pièces encore en terre cuite, selon l'avancement (0 à 1). */
export function layersAt(spec: TileSpec, progress: number): { painted: Layer[]; bare: string; count: number } {
  const { pieces } = resolveTile(spec);
  const count = paintedCount(pieces.length, progress);
  const byRole = new Map<Role, string>();
  let bare = '';
  pieces.forEach((piece, i) => {
    if (i < count) byRole.set(piece.role, (byRole.get(piece.role) ?? '') + piece.d);
    else bare += piece.d;
  });
  const painted = [...byRole.entries()].sort((a, b) => a[0] - b[0] || 0).map(([role, d]) => ({ role, d }));
  // Le fond émaillé passe après la dominante : il ouvre des jours dans les motifs.
  painted.sort((a, b) => order(a.role) - order(b.role));
  return { painted, bare, count };
}

const order = (role: Role) => [1.5, 1, 2, 3][role]!;

export function paintedCount(total: number, progress: number): number {
  if (progress >= 1) return total;
  if (progress <= 0) return 0;
  return Math.min(total - 1, Math.floor(progress * total));
}

/** Graine stable à partir d'un identifiant (FNV-1a, 32 bits). */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
