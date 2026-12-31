import 'react-native-gesture-handler/jestSetup';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** Vraie cryptographie, celle de Node : un identifiant ou une empreinte factice masquerait des erreurs. */
jest.mock('expo-crypto', () => {
  const { createHash, randomUUID } = jest.requireActual('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    randomUUID: () => randomUUID(),
    digestStringAsync: async (_algorithm: string, text: string) => createHash('sha256').update(text).digest('hex'),
  };
});

/** Hors d'un appareil, Expo ne connaît pas le schéma de l'application : on lui donne celui d'app.json. */
jest.mock('expo-linking', () => {
  const actual = jest.requireActual('expo-linking');
  const { scheme } = jest.requireActual('../../app.json').expo;
  return {
    ...actual,
    createURL: (path: string, { queryParams = {} }: { queryParams?: Record<string, string> } = {}) => {
      const query = new URLSearchParams(queryParams).toString();
      return `${scheme}://${path}${query ? `?${query}` : ''}`;
    },
  };
});

/** Réseau présent. Les coupures se simulent dans le backend de démonstration, comme dans l'application. */
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: true }),
  addNetworkStateListener: () => ({ remove: () => undefined }),
}));

/** Mouvement réduit : sous Jest, une animation en boucle tournerait à vide entre deux écrans. */
jest.mock('@/design-system/motion', () => ({
  ...jest.requireActual('@/design-system/motion'),
  useReducedMotion: () => true,
}));

/** Position et calendrier sont des modules natifs, absents ici. Un test qui en a besoin branche les siens. */
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getCurrentPositionAsync: jest.fn(),
}));
jest.mock('expo-calendar/legacy', () => ({ createEventInCalendarAsync: jest.fn(async () => ({ action: 'saved' })) }));
