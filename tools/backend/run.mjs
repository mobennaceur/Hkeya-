/** npm run test:backend : référentiels à jour, attaques contre les règles d'accès, puis contrat complet sur l'adaptateur Supabase. */
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';

const run = (title, command, args, env = {}) => {
  console.log(`\n— ${title}`);
  const { status } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  if (status !== 0) process.exitCode = 1;
};

/** Un vrai serveur HTTP, dans un autre processus que Jest. */
const servers = [];
const serve = (port, ...flags) =>
  new Promise((resolve, reject) => {
    const server = spawn('node', ['tools/backend/serve.mjs', String(port), ...flags], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    servers.push(server);
    server.once('exit', () => reject(new Error(`Le serveur local du port ${port} s’est arrêté.`)));
    createInterface({ input: server.stdout }).on('line', (line) => {
      if (line.startsWith('{')) resolve(JSON.parse(line));
    });
  });

run('Référentiels SQL à jour', 'node', ['tools/backend/reference.mjs', '--check']);
run('Attaques contre les règles d’accès', 'node', [
  '--test',
  '--test-reporter=spec',
  'tools/backend/security.test.mjs',
]);

try {
  const [direct, confirming] = await Promise.all([serve(54399), serve(54398, '--confirm')]);
  run(
    'Contrat du backend sur l’adaptateur Supabase',
    'npx',
    ['jest', '--selectProjects=ios', '--testPathPatterns=tests/backend/supabase.test.ts'],
    {
      HKEYA_TEST_SUPABASE_URL: direct.url,
      HKEYA_TEST_SUPABASE_KEY: direct.key,
      HKEYA_TEST_SUPABASE_SECRET: direct.secret,
      HKEYA_TEST_CONFIRM_URL: confirming.url,
    },
  );
} finally {
  for (const server of servers) {
    server.removeAllListeners('exit');
    server.kill();
  }
}
