/** `app.config.js` : ce qui arrête une construction avant qu'une erreur parte chez les gens. */
type Configure = (input: { config: object }) => object;

const jwt = (role: string) =>
  ['{"alg":"HS256"}', JSON.stringify({ role }), 'signature'].map((x) => Buffer.from(x).toString('base64url')).join('.');

const build = (env: Record<string, string>) => {
  const before = { ...process.env };
  for (const name of Object.keys(process.env)) if (/^(EXPO_PUBLIC_|HKEYA_)/.test(name)) delete process.env[name];
  Object.assign(process.env, env);
  try {
    let configure!: Configure;
    jest.isolateModules(() => {
      configure = jest.requireActual<Configure>('../../app.config.js');
    });
    return configure({ config: { name: 'HKEYA' } });
  } finally {
    process.env = before;
  }
};

describe('construction', () => {
  it.each([
    ['clé secrète', 'sb_secret_abc'],
    ['collée avec un espace', ' sb_secret_abc'],
    ['entre guillemets', '"sb_secret_abc"'],
    ['ancienne clé service_role', jwt('service_role')],
    ['ancienne clé, après un retour à la ligne', `\n${jwt('service_role')}`],
  ])('refuse une variable publique qui contient une %s', (_case, value) => {
    expect(() => build({ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: value })).toThrow(/clé secrète/);
  });

  it('accepte une clé faite pour être publique', () => {
    for (const key of ['sb_publishable_abc', jwt('anon')])
      expect(build({ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key })).toEqual({ name: 'HKEYA' });
  });

  it('refuse une application de magasin sans serveur', () => {
    expect(() => build({ HKEYA_RELEASE: '1' })).toThrow(/EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_PUBLISHABLE/);
    expect(
      build({
        HKEYA_RELEASE: '1',
        EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
      }),
    ).toEqual({ name: 'HKEYA' });
  });
});
