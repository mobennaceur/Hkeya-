/**
 * Isole un nom ou un titre écrit par quelqu'un. Sans cela, « نشر Dar HKEYA «La peau de bœuf» » mélange
 * les deux sens de lecture et renvoie les guillemets du mauvais côté.
 */
export const own = (text: string): string => `\u2068${text}\u2069`;
