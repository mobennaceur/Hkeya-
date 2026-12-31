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

/**
 * Motif de fond : l'étoile et la croix des carreaux tunisiens, réduites à un trait. Un carreau de 96 se répète sans couture.
 * Toujours en arrière-plan, à peine visible : l'image et le texte passent devant.
 */
export const MOTIF = {
  side: 96,
  star: 'M48 0L62.06 14.06L81.94 14.06L81.94 33.94L96 48L81.94 62.06L81.94 81.94L62.06 81.94L48 96L33.94 81.94L14.06 81.94L14.06 62.06L0 48L14.06 33.94L14.06 14.06L33.94 14.06Z',
  heart:
    'M48.00 31.00L52.98 35.98L60.02 35.98L60.02 43.02L65.00 48.00L60.02 52.98L60.02 60.02L52.98 60.02L48.00 65.00L43.02 60.02L35.98 60.02L35.98 52.98L31.00 48.00L35.98 43.02L35.98 35.98L43.02 35.98Z',
} as const;
