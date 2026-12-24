/**
 * Icônes HKEYA : grille de 24, trait de 1,75, extrémités rondes.
 * Quand la forme s'y prête, elles reprennent l'arche et le carreau de la marque.
 * `fill` est réservé aux commandes de lecture et aux états actifs.
 */
export interface IconDrawing {
  readonly stroke?: readonly string[];
  readonly fill?: readonly string[];
  /** À retourner quand la mise en page se lit de droite à gauche. */
  readonly directional?: boolean;
}

const heart =
  'M12 19.6C6.8 16.2 4 13 4 9.6 4 7.2 5.8 5.4 8 5.4c1.6 0 3.1.9 4 2.5.9-1.6 2.4-2.5 4-2.5 2.2 0 4 1.8 4 4.2 0 3.4-2.8 6.6-8 10Z';
const bookmark = 'M6.5 20.2V9.3a5.5 5.5 0 0 1 11 0v10.9L12 16.4Z';

export const icons = {
  home: { stroke: ['M4.5 20.5V11a7.5 7.5 0 0 1 15 0v9.5Z', 'M9.5 20.5v-5a2.5 2.5 0 0 1 5 0v5'] },
  homeActive: {
    fill: ['M4.5 20.5a.9.9 0 0 1-.9-.9V11a8.4 8.4 0 0 1 16.8 0v8.6a.9.9 0 0 1-.9.9h-4.6v-5.2a2.9 2.9 0 0 0-5.8 0v5.2Z'],
  },
  explore: { stroke: ['M10.8 17.6a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.6Z', 'm15.8 15.8 4.4 4.4'] },
  exploreActive: { stroke: ['m16 16 4.2 4.2'], fill: ['M10.8 18.5a7.7 7.7 0 1 0 0-15.4 7.7 7.7 0 0 0 0 15.4Z'] },
  wall: {
    stroke: [
      'M4.2 4.2h6.6v6.6H4.2Z',
      'M13.2 4.2h6.6v6.6h-6.6Z',
      'M4.2 13.2h6.6v6.6H4.2Z',
      'M16.5 13.2l3.3 3.3-3.3 3.3-3.3-3.3Z',
    ],
  },
  wallActive: {
    fill: [
      'M4.3 3.4h6.5v7.4H3.4V4.3a.9.9 0 0 1 .9-.9Z',
      'M13.2 3.4h6.5a.9.9 0 0 1 .9.9v6.5h-7.4Z',
      'M3.4 13.2h7.4v7.4H4.3a.9.9 0 0 1-.9-.9Z',
      'M16.9 12.8l4 4-4 4-4-4Z',
    ],
  },
  profile: { stroke: ['M12 11.4a3.9 3.9 0 1 0 0-7.8 3.9 3.9 0 0 0 0 7.8Z', 'M4.8 20.4a7.2 7.2 0 0 1 14.4 0'] },
  profileActive: {
    fill: [
      'M12 11.9a4.4 4.4 0 1 0 0-8.8 4.4 4.4 0 0 0 0 8.8Z',
      'M3.9 20.6a8.1 8.1 0 0 1 16.2 0 .7.7 0 0 1-.7.7H4.6a.7.7 0 0 1-.7-.7Z',
    ],
  },
  mic: {
    stroke: [
      'M12 14.6a3.4 3.4 0 0 0 3.4-3.4V6.8a3.4 3.4 0 0 0-6.8 0v4.4a3.4 3.4 0 0 0 3.4 3.4Z',
      'M5.6 11.4a6.4 6.4 0 0 0 12.8 0',
      'M12 17.8v2.8',
    ],
  },
  bell: { stroke: ['M6 16.6V11a6 6 0 0 1 12 0v5.6l1.6 1.6H4.4Z', 'M10 20.6h4'] },
  back: { stroke: ['M14.5 5.5 8 12l6.5 6.5'], directional: true },
  forward: { stroke: ['M9.5 5.5 16 12l-6.5 6.5'], directional: true },
  down: { stroke: ['M5.5 9.2 12 15.7l6.5-6.5'] },
  close: { stroke: ['M6 6l12 12', 'M18 6 6 18'] },
  check: { stroke: ['M5 12.6l4.6 4.6L19 7.4'] },
  plus: { stroke: ['M12 5v14', 'M5 12h14'] },
  play: { fill: ['M8 5.3a.9.9 0 0 1 1.4-.75l9.6 6.7a.9.9 0 0 1 0 1.5l-9.6 6.7A.9.9 0 0 1 8 18.7Z'] },
  pause: {
    fill: [
      'M7.4 5h2.2a.9.9 0 0 1 .9.9v12.2a.9.9 0 0 1-.9.9H7.4a.9.9 0 0 1-.9-.9V5.9a.9.9 0 0 1 .9-.9Z',
      'M14.4 5h2.2a.9.9 0 0 1 .9.9v12.2a.9.9 0 0 1-.9.9h-2.2a.9.9 0 0 1-.9-.9V5.9a.9.9 0 0 1 .9-.9Z',
    ],
  },
  stop: {
    fill: [
      'M7.4 6h9.2A1.4 1.4 0 0 1 18 7.4v9.2a1.4 1.4 0 0 1-1.4 1.4H7.4A1.4 1.4 0 0 1 6 16.6V7.4A1.4 1.4 0 0 1 7.4 6Z',
    ],
  },
  rewind: { stroke: ['M5 12.4a7 7 0 1 0 2.3-5.2L5 9.3', 'M5 4.8v4.5h4.5'] },
  skip: { stroke: ['M19 12.4a7 7 0 1 1-2.3-5.2L19 9.3', 'M19 4.8v4.5h-4.5'] },
  redo: { stroke: ['M5 12.4a7 7 0 1 0 2.3-5.2L5 9.3', 'M5 4.8v4.5h4.5'] },
  thanks: { stroke: [heart] },
  thanksActive: { fill: [heart], stroke: [heart] },
  save: { stroke: [bookmark] },
  saveActive: { fill: [bookmark], stroke: [bookmark] },
  share: {
    stroke: [
      'M12 14.5V3.8',
      'M8.2 7.4 12 3.6l3.8 3.8',
      'M6 11.5v6.9a1.6 1.6 0 0 0 1.6 1.6h8.8a1.6 1.6 0 0 0 1.6-1.6v-6.9',
    ],
  },
  /** Poser une page sur l'écran d'accueil, tel que le menu du téléphone le dessine. */
  addHome: {
    stroke: [
      'M6.6 3.8h10.8a2.8 2.8 0 0 1 2.8 2.8v10.8a2.8 2.8 0 0 1-2.8 2.8H6.6a2.8 2.8 0 0 1-2.8-2.8V6.6a2.8 2.8 0 0 1 2.8-2.8Z',
      'M12 8.3v7.4',
      'M8.3 12h7.4',
    ],
  },
  more: {
    fill: [
      'M5.6 13.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z',
      'M12 13.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z',
      'M18.4 13.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z',
    ],
  },
  settings: {
    stroke: [
      'M4 7.5h9.4',
      'M18.6 7.5H20',
      'M16 10.1a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z',
      'M4 16.5h1.4',
      'M10.6 16.5H20',
      'M8 19.1a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z',
    ],
  },
  filter: { stroke: ['M4.5 7h15', 'M7.5 12h9', 'M10.5 17h3'] },
  clock: { stroke: ['M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4Z', 'M12 7.6V12l2.8 2'] },
  moon: { stroke: ['M19.8 14.4A8.2 8.2 0 0 1 9.6 4.2a8.2 8.2 0 1 0 10.2 10.2Z'] },
  speed: { stroke: ['M4.2 17.4a8.4 8.4 0 1 1 15.6 0', 'm12 14.2 3.6-4.6'] },
  text: { stroke: ['M5 6.5h14', 'M5 11h14', 'M5 15.5h9'], directional: true },
  lock: { stroke: ['M5.8 11h12.4v9.2H5.8Z', 'M8.4 11V8.2a3.6 3.6 0 0 1 7.2 0V11'] },
  globe: {
    stroke: [
      'M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4Z',
      'M3.8 12h16.4',
      'M12 3.8c2.2 2.3 3.3 5 3.3 8.2S14.2 17.9 12 20.2c-2.2-2.3-3.3-5-3.3-8.2S9.8 6.1 12 3.8Z',
    ],
  },
  edit: { stroke: ['M4.5 19.5l.9-4L16 4.9a1.7 1.7 0 0 1 2.4 0l.7.7a1.7 1.7 0 0 1 0 2.4L8.5 18.6Z', 'm14 6.9 3.1 3.1'] },
  trash: { stroke: ['M4.8 7h14.4', 'M9.4 7V4.8h5.2V7', 'M6.6 7l.8 13h9.2l.8-13', 'M10.3 10.8v5.6', 'M13.7 10.8v5.6'] },
  flag: { stroke: ['M6 20.5V4.2', 'M6 5h11.4l-2.6 4 2.6 4H6'], directional: true },
  block: { stroke: ['M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4Z', 'm6.3 6.3 11.4 11.4'] },
  alert: { stroke: ['M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4Z', 'M12 7.8v5', 'M12 16v.2'] },
  offline: {
    stroke: [
      'M4.6 9.8a11 11 0 0 1 4-2.3',
      'M12.6 6.7a11 11 0 0 1 6.8 3.1',
      'M7.6 13.2a6.6 6.6 0 0 1 3.2-1.8',
      'M12 17.6v.2',
      'M4.5 4.5l15 15',
    ],
  },
  eye: {
    stroke: [
      'M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z',
      'M12 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z',
    ],
  },
  eyeOff: {
    stroke: [
      'M9.2 6.3A9 9 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.6 3.3',
      'M6.2 7.6A15.700 15.700 0 0 0 2.800 12s3.400 6.200 9.200 6.200a9 9 0 0 0 4.200-1',
      'M4 4l16 16',
    ],
  },
  pin: {
    stroke: [
      'M12 20.6c4.400-4.200 6.600-7.500 6.600-10.200a6.600 6.600 0 0 0-13.200 0c0 2.700 2.200 6 6.600 10.200Z',
      'M12 12.600a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600Z',
    ],
  },
  mail: { stroke: ['M3.800 6h16.400v12H3.800Z', 'm4.200 6.600 7.800 6.200 7.800-6.200'] },
  next: {
    stroke: ['M18.200 6v12'],
    fill: ['M5.800 6.600a.8.8 0 0 1 1.260-.65l7.600 5.400a.8.8 0 0 1 0 1.300l-7.600 5.400a.8.8 0 0 1-1.260-.65Z'],
  },
} as const satisfies Record<string, IconDrawing>;

export type IconName = keyof typeof icons;
