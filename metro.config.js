const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * Zod livre ses messages d'erreur en une cinquantaine de langues, 340 Ko que rien n'emploie : HKEYA écrit les siens.
 * Sa liste de langues est donc remplacée par la seule langue anglaise.
 */
const ZOD_LOCALES = /([\\/]zod[\\/]v4[\\/]locales[\\/])index\.(c?js)$/;
config.resolver.resolveRequest = (context, name, platform) => {
  const found = context.resolveRequest(context, name, platform);
  return found.type === 'sourceFile' && ZOD_LOCALES.test(found.filePath)
    ? { ...found, filePath: found.filePath.replace(ZOD_LOCALES, '$1en.$2') }
    : found;
};

module.exports = config;
