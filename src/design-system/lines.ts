/**
 * Zain, en cadratins : la place que la police réserve au-dessus et au-dessous de la ligne de base, et celle que ses lettres
 * atteignent vraiment (accent d'une capitale, jambe d'un « ج »). Les tests comparent ces nombres aux fichiers de police.
 */
export const ZAIN = { ascent: 1.125, descent: 0.475, highest: 1.09, lowest: 0.63 } as const;

export interface Frame {
  readonly paddingTop: number;
  readonly paddingBottom: number;
  readonly marginTop: number;
  readonly marginBottom: number;
}

/**
 * Cadre d'un texte là où ce qui sort du cadre est coupé : l'accent d'un « À » en haut, les points d'un « ي » en bas. La marge
 * intérieure leur fait de la place, la marge extérieure rend à la page ce que le cadre a gagné.
 *
 * Un navigateur pose la police au milieu de sa ligne. iOS aussi, sauf quand la ligne est plus courte que la police : il la pose
 * alors trop haut, et le cadre la redescend.
 */
export function textFrame(fontSize: number, lineHeight: number, os: 'ios' | 'web'): Frame {
  const natural = fontSize * (ZAIN.ascent + ZAIN.descent);
  const down = os === 'ios' ? Math.max(0, (natural - lineHeight) / 2) : 0;
  const baseline = lineHeight / 2 + (fontSize * (ZAIN.ascent - ZAIN.descent)) / 2;
  const above = Math.max(0, fontSize * ZAIN.highest - baseline);
  const below = Math.max(0, fontSize * ZAIN.lowest - (lineHeight - baseline) - down);
  return {
    paddingTop: down + above,
    marginTop: -above,
    paddingBottom: below,
    marginBottom: -(down + below),
  };
}
