import { LIMITS } from './domain.ts';

/**
 * Mise à plat d'un texte pour la recherche : accents latins, voyelles arabes et variantes d'une même lettre.
 * Les caractères invisibles partent d'abord : glissés dans un nom réservé, ils le feraient passer pour un autre.
 * La fonction SQL `hkeya_normalize` applique exactement les mêmes règles : un test compare les deux.
 */
const LETTERS: Record<string, string> = {
  أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ئ: 'ي', ؤ: 'و', ة: 'ه',
  // Lettres tunisiennes : « ڨابس » doit trouver « قابس »
  ڨ: 'ق', ڤ: 'ف', پ: 'ب', چ: 'ج',
  œ: 'oe', æ: 'ae',
}; // prettier-ignore

export function normalize(text: string): string {
  return text
    .replace(/[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱىئؤةڨڤپچœæ]/g, (c) => LETTERS[c] ?? c)
    .replace(/[^0-9a-z\u0621-\u064a\u066e-\u06d3]+/g, ' ')
    .trim();
}

/** Tous les mots de la requête doivent apparaître, dans n'importe quel ordre. */
export function matches(haystack: string, query: string): boolean {
  const words = normalize(query.slice(0, LIMITS.queryMax)).split(' ').filter(Boolean).slice(0, 8);
  if (!words.length) return true;
  const text = normalize(haystack);
  return words.every((w) => text.includes(w));
}

/** Noms réservés : personne ne parle au nom de l'application. La base applique la même règle (contrainte `name_not_ours`). */
export const isReservedName = (name: string): boolean => /(^| )(hkeya|حكايه)( |$)/.test(normalize(name));
