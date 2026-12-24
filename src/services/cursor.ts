/**
 * Repère de page : les valeurs de tri de la dernière histoire vue, et non son seul identifiant.
 * La page suivante reste juste même si cette histoire a disparu ou reçu des mercis entre-temps.
 */
export type Cursor = readonly [thanks: number, publishedAt: string, id: string];

export const writeCursor = (cursor: Cursor): string => JSON.stringify(cursor);
export const readCursor = (raw: string | null | undefined): Cursor | null => (raw ? (JSON.parse(raw) as Cursor) : null);
