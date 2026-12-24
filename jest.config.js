/** Les mêmes tests passent deux fois : une avec les modules iOS, une avec ceux d'Android. */
const common = {
  // Prescrit par Reanimated 4.7 : charge la version JavaScript des animations, sans module natif.
  resolver: 'react-native-reanimated/jest/resolver',
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}', '<rootDir>/src/**/*.test.{ts,tsx}'],
  setupFiles: ['<rootDir>/tests/support/setup.ts'],
  setupFilesAfterEnv: ['<rootDir>/tests/support/after-env.ts'],
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
};

/**
 * L'application est livrée avec le compilateur React (app.json, experiments.reactCompiler). Jest ne l'active pas de lui-même :
 * sans cette ligne, on testerait un autre code que celui des téléphones, et une heure figée passerait inaperçue.
 */
const withReactCompiler = (platform) =>
  Object.fromEntries(
    Object.entries(require(`jest-expo/${platform}/jest-preset`).transform)
      .filter(([, rule]) => Array.isArray(rule) && rule[1]?.caller)
      .map(([pattern, [transformer, options]]) => [
        pattern,
        [transformer, { ...options, caller: { ...options.caller, supportsReactCompiler: true } }],
      ]),
  );

module.exports = {
  // Le premier écran charge toute l'application : large sur une machine d'intégration partagée.
  testTimeout: 30_000,
  projects: ['ios', 'android'].map((platform) => ({
    displayName: platform,
    preset: `jest-expo/${platform}`,
    transform: withReactCompiler(platform),
    ...common,
  })),
};
