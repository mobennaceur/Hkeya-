/** Espaces insécables du français : un point d'interrogation ou un guillemet ne passe jamais seul à la ligne. */
export const typeset = (text: string): string => text.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');
