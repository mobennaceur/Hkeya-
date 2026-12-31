/** Une ligne commence par une majuscule, même quand elle s'ouvre sur un jour ou un mois. */
export const capital = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

/** Espaces insécables du français : un point d'interrogation ou un guillemet ne passe jamais seul à la ligne. */
export const typeset = (text: string): string => text.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');
