/**
 * @jest-environment <rootDir>/tests/support/network-environment.js
 */
import { newId } from '@/lib/id';
import { createSupabaseBackend } from '@/services/supabase';

import { describeBackend, outingOf } from './contract';

const { nodeNetwork } = globalThis as unknown as { nodeNetwork: Pick<typeof globalThis, 'fetch' | 'Response'> };

const url = process.env.HKEYA_TEST_SUPABASE_URL;
const key = process.env.HKEYA_TEST_SUPABASE_KEY;
/** Le même serveur, réglé pour exiger la confirmation de l'adresse. */
const confirmUrl = process.env.HKEYA_TEST_CONFIRM_URL;

if (url && key && confirmUrl) {
  /** L'adaptateur de l'application, avec un trousseau en mémoire et le vrai réseau. */
  const connect = (to = url, network: typeof fetch = nodeNetwork.fetch) => {
    const vault = new Map<string, string>();
    return createSupabaseBackend(to, key, {
      fetch: network,
      storage: {
        getItem: async (name) => vault.get(name) ?? null,
        setItem: async (name, value) => void vault.set(name, value),
        removeItem: async (name) => void vault.delete(name),
      },
    });
  };

  describeBackend('Supabase', async () => connect());

  /**
   * Seul écart connu du serveur local : il rend une liste d'identités vide pour un nouveau compte à confirmer,
   * alors que Supabase hébergé réserve cette réponse aux adresses déjà prises. On rétablit la réponse hébergée.
   */
  const likeHosted: typeof fetch = async (input, init) => {
    const answer = await nodeNetwork.fetch(input, init);
    if (!String(input).includes('/auth/v1/signup') || !answer.ok) return answer;
    const body = await answer.json();
    return nodeNetwork.Response.json({ ...body, identities: [{ provider: 'email' }] });
  };

  /** Ouvre le lien du dernier e-mail reçu, comme le ferait la messagerie, et rend l'adresse vers laquelle il renvoie. */
  const followLink = async (server: string, email: string): Promise<string> => {
    const answer = await nodeNetwork.fetch(`${server}/inbox/api/messages`);
    const box = (await answer.json()) as { messages?: { to: string; link: string }[] } | { to: string; link: string }[];
    const message = (Array.isArray(box) ? box : (box.messages ?? [])).find((m) => m.to === email);
    if (!message) throw new Error(`aucun e-mail pour ${email}`);
    const opened = await nodeNetwork.fetch(message.link, { redirect: 'manual' });
    return opened.headers.get('location') ?? '';
  };

  describe('liens reçus par e-mail', () => {
    it('« mot de passe oublié » mène à un nouveau mot de passe', async () => {
      const backend = connect();
      const email = `oubli.${Date.now()}@exemple.tn`;
      await backend.auth.signUp({ name: 'Oubli', email, password: 'couscous1' });
      await backend.auth.signOut();
      expect(await backend.auth.requestPasswordReset(email)).toBe('email');
      const link = await followLink(url, email);
      expect(link).toMatch(/^hkeya:\/\/auth\/recovery\?code=/);
      expect(await backend.auth.acceptLink(link)).toBe('recovery');
      await backend.auth.setPassword('lablabi22');
      await backend.auth.signOut();
      await backend.auth.signIn({ email, password: 'lablabi22' });
      // Un lien ne sert qu'une fois.
      await expect(backend.auth.acceptLink(link)).rejects.toMatchObject({ code: 'linkExpired' });
    });

    it('une adresse inconnue reçoit la même réponse, pour ne rien révéler', async () => {
      const backend = connect();
      expect(await backend.auth.requestPasswordReset('personne@exemple.tn')).toBe('email');
    });

    it('le compte s’ouvre une fois l’adresse confirmée', async () => {
      const backend = connect(confirmUrl, likeHosted);
      const account = { name: 'Confirmée', email: `confirme.${Date.now()}@exemple.tn`, password: 'couscous1' };
      expect(await backend.auth.signUp(account)).toBe('confirmEmail');
      expect(await backend.auth.session()).toBeNull();
      await expect(backend.auth.signIn(account)).rejects.toMatchObject({ code: 'emailNotConfirmed' });
      expect(await backend.auth.acceptLink(await followLink(confirmUrl, account.email))).toBe('confirmed');
      expect((await backend.people.me())!.name).toBe('Confirmée');
    });

    it('un lien étranger à HKEYA est ignoré, un lien refusé est expliqué', async () => {
      const backend = connect();
      expect(await backend.auth.acceptLink('hkeya://place/douz?code=abc')).toBeNull();
      expect(await backend.auth.acceptLink('hkeya://auth/callback')).toBeNull();
      await expect(
        backend.auth.acceptLink('hkeya://auth/callback?error=access_denied&error_code=otp_expired'),
      ).rejects.toMatchObject({
        code: 'linkExpired',
      });
    });
  });

  describe('particularités de Supabase', () => {
    it('sans réseau, un visiteur organise quand même sa sortie ; avec un compte, l’échec se dit', async () => {
      let cut = true;
      const backend = connect(url, async (input, init) => {
        if (cut) throw new TypeError('Network request failed');
        return nodeNetwork.fetch(input, init);
      });
      await backend.outings.save(outingOf());
      expect(await backend.outings.list()).toHaveLength(1);
      cut = false;
      await backend.auth.signUp({ name: 'Tunnel', email: `tunnel.${Date.now()}@exemple.tn`, password: 'couscous1' });
      cut = true;
      await expect(backend.outings.list()).rejects.toMatchObject({ code: 'network' });
      // Une coupure pendant la reprise ne vide pas l'appareil : au retour du réseau, tout arrive.
      await expect(backend.adopt()).rejects.toMatchObject({ code: 'network' });
      cut = false;
      expect(await backend.adopt()).toBe(1);
      expect(await backend.outings.list()).toHaveLength(1);
    });

    it('sans compte, une proposition demande de se connecter', async () => {
      const backend = connect();
      await expect(
        backend.suggestions.send(newId(), { name: 'Rimel', region: 'bizerte', kind: 'sea', text: 'x'.repeat(30) }),
      ).rejects.toMatchObject({ code: 'authRequired' });
      expect(await backend.suggestions.mine()).toEqual([]);
    });
  });
} else {
  it.skip('Supabase : à lancer avec « npm run test:backend »', () => undefined);
}
