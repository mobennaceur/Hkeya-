/**
 * Garde-fou des constructions. Le reste de la configuration vit dans app.json ; ce fichier ne fait que refuser deux erreurs
 * qu'on ne verrait qu'une fois l'application entre les mains du public.
 */
const { Buffer } = require('node:buffer');

const PUBLIC = Object.entries(process.env).filter(([name, value]) => name.startsWith('EXPO_PUBLIC_') && value);

/**
 * Une clé qui contourne les règles d'accès n'a rien à faire dans une application : tout le monde peut l'en extraire.
 * On la cherche dans toute la valeur : une clé collée garde parfois un espace, un guillemet ou un retour à la ligne.
 */
const isSecret = (value) =>
  value.includes('sb_secret_') ||
  [...value.matchAll(/eyJ[\w-]+\.([\w-]+)/g)].some(([, payload]) => {
    try {
      return JSON.parse(Buffer.from(payload, 'base64url').toString()).role === 'service_role';
    } catch {
      return false;
    }
  });

module.exports = ({ config }) => {
  const leaked = PUBLIC.filter(([, value]) => isSecret(value)).map(([name]) => name);
  if (leaked.length) {
    throw new Error(
      `${leaked.join(', ')} contient une clé secrète Supabase. Utiliser la clé « publishable », et renouveler celle-ci.`,
    );
  }
  // Profil « production » d'eas.json : une application envoyée aux magasins ne doit pas partir en démonstration par oubli.
  if (process.env.HKEYA_RELEASE) {
    const missing = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'].filter(
      (name) => !process.env[name],
    );
    if (missing.length)
      throw new Error(`Construction de production sans serveur : renseigner ${missing.join(' et ')}.`);
  }
  // Version web posée dans un sous-dossier, comme https://<compte>.github.io/<dépôt>/.
  const baseUrl = process.env.HKEYA_BASE_URL;
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
