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
 * Cadre d'un texte sur iPhone. Quand l'interligne est plus court que la police, iOS pose le texte trop haut et coupe ce qui
 * dépasse de son cadre. Ici, la marge intérieure redescend le texte là où les autres plateformes le posent et laisse la place
 * des accents et des jambes ; la marge extérieure rend à la page ce que le cadre a gagné.
 */
export function iphoneFrame(fontSize: number, lineHeight: number): Frame {
  const natural = fontSize * (ZAIN.ascent + ZAIN.descent);
  const down = Math.max(0, (natural - lineHeight) / 2);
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
