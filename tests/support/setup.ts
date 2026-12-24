import 'react-native-gesture-handler/jestSetup';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** Coffre des enregistrements en mémoire : les tests n'écrivent aucun fichier. */
jest.mock('@/services/recordings', () => {
  const kept = new Map<string, ArrayBuffer>();
  return {
    recordings: {
      keep: jest.fn(async (_uri: string, id: string) => {
        kept.set(`${id}.m4a`, new Uint8Array([1, 2, 3, 4]).buffer);
        return `${id}.m4a`;
      }),
      uri: jest.fn(async (reference: string) => {
        if (!kept.has(reference)) throw new Error('absent');
        return `file:///recordings/${reference}`;
      }),
      read: jest.fn(async (reference: string) => ({
        body: kept.get(reference),
        contentType: 'audio/mp4',
        extension: 'm4a',
      })),
      remove: jest.fn(async (reference: string) => void kept.delete(reference)),
      clear: jest.fn(async () => kept.clear()),
    },
  };
});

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

/** Expo-audio est un module natif, absent ici : lecteur muet et micro refusé. Les tests du lecteur et du micro branchent les leurs. */
jest.mock('expo-audio', () => {
  const refused = async () => ({ granted: false, canAskAgain: true, status: 'denied', expires: 'never' });
  return {
    AudioQuality: { HIGH: 96 },
    IOSOutputFormat: { MPEG4AAC: 'aac ' },
    setAudioModeAsync: async () => undefined,
    createAudioPlayer: () => ({
      addListener: () => ({ remove: () => undefined }),
      replace: () => undefined,
      play: () => undefined,
      pause: () => undefined,
    }),
    useAudioPlayer: () => ({ play: () => undefined, pause: () => undefined, seekTo: async () => undefined }),
    useAudioPlayerStatus: () => ({ playing: false, didJustFinish: false, currentTime: 0 }),
    useAudioRecorder: () => ({
      uri: null,
      getStatus: () => ({ isRecording: false, durationMillis: 0 }),
      stop: async () => undefined,
    }),
    getRecordingPermissionsAsync: refused,
    requestRecordingPermissionsAsync: refused,
  };
});
