/** npm run test:server : exporte l'application branchée sur un Supabase local, puis rejoue une histoire entre deux personnes. */
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';

const server = spawn('node', ['tools/backend/serve.mjs', '54395'], { stdio: ['ignore', 'pipe', 'ignore'] });
const run = (command, args, env) =>
  spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;
try {
  const { url, key } = await new Promise((resolve, reject) => {
    server.once('exit', () => reject(new Error('Le serveur local s’est arrêté.')));
    createInterface({ input: server.stdout }).on('line', (line) => line.startsWith('{') && resolve(JSON.parse(line)));
  });
  const env = {
    EXPO_PUBLIC_DATA_SOURCE: 'supabase',
    EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  };
  // Cache vidé : les variables EXPO_PUBLIC_ sont recopiées dans le code au moment de l'export.
  process.exitCode =
    run('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist-serveur', '--clear'], env) ||
    run('node', ['--test', '--test-reporter=spec', 'tests/web/serveur.test.mjs'], { HKEYA_DIST: 'dist-serveur' });
} finally {
  server.removeAllListeners('exit');
  server.kill();
}
