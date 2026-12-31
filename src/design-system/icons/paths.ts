/**
 * Icônes HKEYA : grille de 24, trait de 1,8, extrémités rondes. L'arche, le soleil et le relief du pays reviennent
 * chaque fois que la forme s'y prête. `accent` porte la couleur terracotta quand l'icône est active.
 */
export interface IconDrawing {
  readonly stroke?: readonly string[];
  readonly fill?: readonly string[];
  readonly accent?: readonly string[];
  /** À retourner quand la mise en page se lit de droite à gauche. */
  readonly directional?: boolean;
}

const circle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}a${r} ${r} 0 1 0 0 ${2 * r}a${r} ${r} 0 1 0 0-${2 * r}Z`;
const ribbon = 'M6.5 4.2h11a.9.9 0 0 1 .9.9v15.2l-6.4-4.3-6.4 4.3V5.1a.9.9 0 0 1 .9-.9Z';
const drop = 'M12 21c4.7-4.5 7-8.1 7-11.2a7 7 0 0 0-14 0c0 3.1 2.3 6.7 7 11.2Z';
const redo = ['M5 12.4a7 7 0 1 0 2.3-5.2L5 9.3', 'M5 4.8v4.5h4.5'];

export const icons = {
  // Navigation
  discover: { stroke: ['M4.5 20.5V11a7.5 7.5 0 0 1 15 0v9.5Z', 'M9.5 20.5v-5.3a2.5 2.5 0 0 1 5 0v5.3'], accent: ['M9.5 20.5v-5.3a2.5 2.5 0 0 1 5 0v5.3Z'] },
  map: { stroke: [drop, circle(12, 9.8, 2.3)], accent: [circle(12, 9.8, 2.6)] },
  outings: {
    stroke: ['M6.5 5.5h11a2.5 2.5 0 0 1 2.5 2.5v9.8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.8V8a2.5 2.5 0 0 1 2.5-2.5Z', 'M4 10.3h16', 'M8.5 3.3v3.9', 'M15.5 3.3v3.9'],
    accent: [circle(12, 15.2, 2.3)],
  },
  notebook: {
    stroke: ['M7 3.8h10a2 2 0 0 1 2 2v12.4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5.8a2 2 0 0 1 2-2Z', 'M8.6 3.8v16.4'],
    accent: [circle(13.8, 10, 2.3)],
    directional: true,
  },

  // Envies
  sea: { stroke: ['M3.5 9.5c2.1 0 2.1-1.7 4.25-1.7s2.15 1.7 4.25 1.7 2.15-1.7 4.25-1.7 2.15 1.7 4.25 1.7', 'M3.5 14.5c2.1 0 2.1-1.7 4.25-1.7s2.15 1.7 4.25 1.7 2.15-1.7 4.25-1.7 2.15 1.7 4.25 1.7', 'M3.5 19.3c2.1 0 2.1-1.7 4.25-1.7s2.15 1.7 4.25 1.7 2.15-1.7 4.25-1.7 2.15 1.7 4.25 1.7'] },
  village: { stroke: ['M3.8 20.2V11.3h7.4v8.9', 'M11.2 20.2V8.3a4.5 4.5 0 0 1 9 0v11.9Z', 'M3.8 20.2h7.4', 'M14.2 20.2v-4a1.5 1.5 0 0 1 3 0v4', 'M7.5 14.3v.1'] },
  heritage: { stroke: ['M4.5 7.2 12 3.6l7.5 3.6Z', 'M6.5 10v7', 'M12 10v7', 'M17.5 10v7', 'M4.5 20.2h15'] },
  nature: { stroke: ['M12 20.5v-7', 'M12 13.5a4.7 4.7 0 0 1-4.7-4.7C7.3 5.8 9.4 4.3 12 3c2.6 1.3 4.7 2.8 4.7 5.8a4.7 4.7 0 0 1-4.7 4.7Z', 'M12 18.2c-2.7 0-4.7-1.3-5.5-3.7', 'M12 18.2c2.7 0 4.7-1.3 5.5-3.7'] },
  desert: { stroke: ['M2.8 19c3.2-5.6 6-8.3 8.4-8.3 2.9 0 3.7 5.4 10 8.3Z', 'M11.2 10.7c-.6 3.1-.2 5.7 1.6 8.3', circle(17.5, 6.5, 2.3)] },
  craft: { stroke: ['M9 4h6', 'M10 4v2.7c0 1.3-4 2.7-4 7.1 0 3.3 2.2 6.4 6 6.4s6-3.1 6-6.4c0-4.4-4-5.8-4-7.1V4', 'M6.6 12.3h10.8'] },

  // Repères d'un lieu ou d'une journée
  car: { stroke: ['M4.5 17.5v-4.3l1.7-5a2.3 2.3 0 0 1 2.2-1.6h7.2a2.3 2.3 0 0 1 2.2 1.6l1.7 5v4.3Z', 'M4.7 12.8h14.6', 'M7 17.5v1.7', 'M17 17.5v1.7', 'M7.9 15.2h.1', 'M16 15.2h.1'] },
  clock: { stroke: [circle(12, 12, 8.2), 'M12 7.6V12l2.8 2'] },
  sun: { stroke: [circle(12, 12, 3.9), 'M12 3.2v1.9', 'M12 18.9v1.9', 'M3.2 12h1.9', 'M18.9 12h1.9', 'm5.8 5.8 1.3 1.3', 'm16.9 16.9 1.3 1.3', 'm18.2 5.8-1.3 1.3', 'm7.1 16.9-1.3 1.3'] },
  sunset: { stroke: ['M7.3 16.3a4.7 4.7 0 0 1 9.4 0', 'M3.3 16.3h17.4', 'M7.5 20h9', 'M12 5.2v3', 'm5.6 8.7 1.6 1.6', 'm18.4 8.7-1.6 1.6'] },
  ticket: { stroke: ['M5 6.8h14a1 1 0 0 1 1 1v2.3a2 2 0 0 0 0 3.8v2.3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2.3a2 2 0 0 0 0-3.8V7.8a1 1 0 0 1 1-1Z', 'M14.2 9.5v5'] },
  family: { stroke: [circle(8.2, 6.9, 2.7), 'M3.5 19.8v-3a4.7 4.7 0 0 1 9.4 0v3', circle(16.9, 11.2, 2), 'M13.9 19.8v-.9a3.1 3.1 0 0 1 6.2 0v.9'] },
  walk: { stroke: ['M3 19.5 9.2 8.3l3.6 6 2-3.2 6.2 8.4Z', 'm7.3 11.8 1.9 1.4 1.7-1.7'] },
  people: { stroke: [circle(9, 8, 3), 'M3.6 19.5v-.8a5.4 5.4 0 0 1 10.8 0v.8', 'M15.3 5.2a3 3 0 0 1 0 5.6', 'M17 14a5.4 5.4 0 0 1 3.4 4.9v.6'] },
  bag: { stroke: ['M6.5 8.2h11a1 1 0 0 1 1 1.1l-.8 9.7a1.3 1.3 0 0 1-1.3 1.2H7.6A1.3 1.3 0 0 1 6.3 19l-.8-9.7a1 1 0 0 1 1-1.1Z', 'M8.7 10.7V7a3.3 3.3 0 0 1 6.6 0v3.7'] },
  cup: { stroke: ['M5 9.3h11v5.2a4.7 4.7 0 0 1-4.7 4.7H9.7A4.7 4.7 0 0 1 5 14.5Z', 'M16 10.7h1.2a2.3 2.3 0 0 1 0 4.6H16', 'M8.6 4.3v1.9', 'M12.4 4.3v1.9'], directional: true },
  route: { stroke: [circle(6.5, 18, 2.2), circle(17.5, 6, 2.2), 'M8.7 18h6.1a3 3 0 0 0 0-6H9.2a3 3 0 0 1 0-6h6.1'] },
  locate: { stroke: [circle(12, 12, 6.2), 'M12 2.8v3', 'M12 18.2v3', 'M2.8 12h3', 'M18.2 12h3'], fill: [circle(12, 12, 1.9)] },
  signpost: { stroke: ['M12 3.2v17.6', 'M12 5.2h6.2l2 2.3-2 2.3H12', 'M12 11.7H6l-2 2.3 2 2.3h6', 'M9.3 20.8h5.4'] },
  camera: { stroke: ['M5.5 7.5h2.6l1.5-2.3h4.8l1.5 2.3h2.6A1.5 1.5 0 0 1 20 9v8.8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.8V9a1.5 1.5 0 0 1 1.5-1.5Z', circle(12, 13.2, 3.2)] },
  list: { stroke: ['M9 6.5h11', 'M9 12h11', 'M9 17.5h11', 'M4.6 6.5h.1', 'M4.6 12h.1', 'M4.6 17.5h.1'], directional: true },

  // Commandes
  search: { stroke: [circle(10.8, 10.8, 6.6), 'm15.7 15.7 4.5 4.5'] },
  bell: { stroke: ['M6 16.8V11a6 6 0 0 1 12 0v5.8l1.5 1.7h-15Z', 'M10 21h4'] },
  back: { stroke: ['M14.5 5.5 8 12l6.5 6.5'], directional: true },
  forward: { stroke: ['M9.5 5.5 16 12l-6.5 6.5'], directional: true },
  down: { stroke: ['M5.5 9.2 12 15.7l6.5-6.5'] },
  arrowUp: { stroke: ['M12 19.5v-15', 'm5.8 10.7 6.2-6.2 6.2 6.2'] },
  arrowDown: { stroke: ['M12 4.5v15', 'm5.8 13.3 6.2 6.2 6.2-6.2'] },
  close: { stroke: ['M6 6l12 12', 'M18 6 6 18'] },
  check: { stroke: ['M5 12.6l4.6 4.6L19 7.4'] },
  plus: { stroke: ['M12 5v14', 'M5 12h14'] },
  minus: { stroke: ['M5 12h14'] },
  redo: { stroke: redo },
  save: { stroke: [ribbon] },
  saveActive: { fill: [ribbon], stroke: [ribbon] },
  share: { stroke: ['M12 14.5V3.8', 'M8.2 7.4 12 3.6l3.8 3.8', 'M6 11.5v6.9A1.6 1.6 0 0 0 7.6 20h8.8a1.6 1.6 0 0 0 1.6-1.6v-6.9'] },
  /** Poser une page sur l'écran d'accueil, tel que le menu du téléphone le dessine. */
  addHome: { stroke: ['M6.6 3.8h10.8a2.8 2.8 0 0 1 2.8 2.8v10.8a2.8 2.8 0 0 1-2.8 2.8H6.6a2.8 2.8 0 0 1-2.8-2.8V6.6a2.8 2.8 0 0 1 2.8-2.8Z', 'M12 8.3v7.4', 'M8.3 12h7.4'] },
  more: { fill: [circle(5.6, 12, 1.7), circle(12, 12, 1.7), circle(18.4, 12, 1.7)] },
  settings: { stroke: ['M4 7.5h9.4', 'M18.6 7.5H20', circle(16, 7.5, 2.6), 'M4 16.5h1.4', 'M10.6 16.5H20', circle(8, 16.5, 2.6)] },
  filter: { stroke: ['M4.5 7h15', 'M7.5 12h9', 'M10.5 17h3'] },
  globe: { stroke: [circle(12, 12, 8.2), 'M3.8 12h16.4', 'M12 3.8c2.2 2.3 3.3 5 3.3 8.2S14.2 17.9 12 20.2c-2.2-2.3-3.3-5-3.3-8.2S9.8 6.1 12 3.8Z'] },
  edit: { stroke: ['M4.5 19.5l.9-4L16 4.9a1.7 1.7 0 0 1 2.4 0l.7.7a1.7 1.7 0 0 1 0 2.4L8.5 18.6Z', 'm14 6.9 3.1 3.1'] },
  trash: { stroke: ['M4.8 7h14.4', 'M9.4 7V4.8h5.2V7', 'M6.6 7l.8 13h9.2l.8-13', 'M10.3 10.8v5.6', 'M13.7 10.8v5.6'] },
  alert: { stroke: [circle(12, 12, 8.2), 'M12 7.8v5', 'M12 16v.2'] },
  offline: { stroke: ['M4.6 9.8a11 11 0 0 1 4-2.3', 'M12.6 6.7a11 11 0 0 1 6.8 3.1', 'M7.6 13.2a6.6 6.6 0 0 1 3.2-1.8', 'M12 17.6v.2', 'M4.5 4.5l15 15'] },
  eye: { stroke: ['M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z', circle(12, 12, 2.7)] },
  eyeOff: { stroke: ['M9.2 6.3A9 9 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.6 3.3', 'M6.2 7.6A15.7 15.7 0 0 0 2.8 12s3.4 6.2 9.2 6.2a9 9 0 0 0 4.2-1', 'M4 4l16 16'] },
  mail: { stroke: ['M3.8 6h16.4v12H3.8Z', 'm4.2 6.6 7.8 6.2 7.8-6.2'] },
} as const satisfies Record<string, IconDrawing>; // prettier-ignore

export type IconName = keyof typeof icons;
