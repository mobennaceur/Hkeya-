/** Une ligne commence par une majuscule, même quand elle s'ouvre sur un jour ou un mois. */
export const capital = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

/** Si la phrase prend deux lignes, elle se coupe après sa dernière virgule : « depuis La Manouba » reste entier. */
export const breakAtComma = (text: string): string => {
  const comma = Math.max(text.lastIndexOf(', '), text.lastIndexOf('، '));
  return comma < 0 ? text : text.slice(0, comma + 2) + text.slice(comma + 2).replaceAll(' ', '\u00a0');
};

/**
 * Espaces insécables : un point d'interrogation ou un guillemet ne passe jamais seul à la ligne, une unité ne quitte pas son
 * nombre, et « 13 h 45 » reste entier.
 */
export const typeset = (text: string): string =>
  text
    .replace(/ (?=[?!:;»])/g, '\u00a0')
    .replace(/« /g, '«\u00a0')
    .replace(/(\d) (?=(?:h|min|km|س|د|دق|كم)(?![\p{L}\d]))/gu, '$1\u00a0')
    .replace(/(\d\u00a0(?:h|س)) (?=\d)/g, '$1\u00a0');
