/**
 * Marque HKEYA. Le H est une porte : deux piliers, un passage en arche, et le soleil qui se pose sur le linteau.
 * Tracés vectoriels, sans dépendance à React Native. Hauteur 100.
 */
const GATE = 'M0 0H22V20A16 16 0 0 0 54 20V0H76V100H54V76A16 16 0 0 0 22 76V100H0Z';
const SUN = 'M38 3A11.5 11.5 0 1 1 38 26A11.5 11.5 0 1 1 38 3Z';

export const MARK = { width: 76, height: 100, gate: GATE, sun: SUN } as const;

/** Lettrage dessiné pour HKEYA : le H, le Y et le A partagent la même arche. */
export const WORDMARK = {
  width: 417,
  height: 100,
  sun: SUN,
  letters: [
    { x: 0, d: GATE },
    { x: 90, d: 'M0 0H22V40L44 0H72L37 47L75 100H48L22 64V100H0Z' },
    { x: 177, d: 'M0 0H60V21H22V39.5H54V60.5H22V79H60V100H0Z' },
    { x: 251, d: 'M0 0H22V30A16 16 0 0 0 54 30V0H76V30A38 38 0 0 1 49 66.4V100H27V66.4A38 38 0 0 1 0 30Z' },
    { x: 341, d: 'M0 100V38A38 38 0 0 1 76 38V100H54V80H22V100ZM22 60H54V38A16 16 0 0 0 22 38Z' },
  ],
} as const;
