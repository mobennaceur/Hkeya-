/**
 * Textes écrits par les gens : sans caractère invisible (certains retournent la ligne entière, d'autres déguisent un nom)
 * ni blancs aux bords. La base applique les mêmes règles (`private.tidy`, `private.one_line`).
 */
const UNSEEN = /[\u0001-\u0008\u000b-\u001f\u007f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;
const EDGES = /^[ \n\t]+|[ \n\t]+$/g;

export const tidy = (text: string): string => text.replace(UNSEEN, '').replace(EDGES, '');

/** Un nom, un titre, un lieu : une seule ligne. */
export const oneLine = (text: string): string => tidy(text.replace(/[ \t\n\r\f\v]+/g, ' '));
