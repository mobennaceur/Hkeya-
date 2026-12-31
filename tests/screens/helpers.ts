import { act, screen, userEvent, waitFor } from '@testing-library/react-native';

import { useToast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { LOCALES } from '@/i18n';

export const { messages: fr } = LOCALES.fr;

type Name = string | RegExp;
type Role = 'button' | 'radio' | 'checkbox' | 'switch' | 'tab';
const find = (role: Role) => (name: Name) => screen.findByRole(role, { name });
export const button = find('button');
export const radio = find('radio');
export const checkbox = find('checkbox');
export const switched = find('switch');
export const tab = find('tab');
export const header = (name: Name) => screen.findByRole('header', { name });

export const press = async (element: Promise<Parameters<typeof userEvent.press>[0]>) => userEvent.press(await element);
/** Le champ qui porte ce nom : la feuille qui le contient a parfois le même. */
const field = async (label: string) =>
  (await screen.findAllByLabelText(label)).find((element) => element.type === 'TextInput')!;
export const type = async (label: string, text: string) => userEvent.type(await field(label), text);
export const clear = async (label: string) => userEvent.clear(await field(label));

/** Une ligne annonce tout ce qu'elle montre : « El Jem, l'amphithéâtre géant…, 2 h 30 de route ». */
export const startingWith = (text: string) => new RegExp(`^\\u2068?${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

export const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

/** Attend qu'une vérification passe, en laissant avancer l'horloge simulée. */
export async function eventually(check: () => void | Promise<void>) {
  for (let i = 0; ; i++) {
    try {
      return await check();
    } catch (error) {
      if (i === 60) throw error;
      await advance(50);
    }
  }
}

/** Dernier message bref affiché, où que soit la personne. */
export const toastText = () => useToast.getState().current?.text ?? null;
export const signedIn = () => waitFor(() => expect(useSession.getState().status).toBe('member'));
export const signedOut = () => waitFor(() => expect(useSession.getState().status).toBe('guest'));

export const router = () => jest.requireActual('expo-router').router as (typeof import('expo-router'))['router'];
export const go = (href: string) => act(async () => router().push(href as never));

/** Une source lente : chaque réponse attend que l'essai la laisse passer ou la refuse. */
export function hold<T extends object>(target: T, method: keyof T) {
  type Call = (...args: unknown[]) => Promise<unknown>;
  const real = target[method] as unknown as Call;
  const waiting: { accept: () => void; refuse: (error: unknown) => void }[] = [];
  jest.spyOn(target as Record<string, Call>, method as string).mockImplementation(
    (...args) =>
      new Promise((resolve, reject) => {
        waiting.push({ accept: () => void real.apply(target, args).then(resolve, reject), refuse: reject });
      }),
  );
  const next = async (answer: (call: (typeof waiting)[number]) => void) => {
    await act(async () => answer(waiting.shift()!));
    await advance(500);
  };
  return {
    waiting,
    accept: () => next((call) => call.accept()),
    refuse: (error: unknown) => next((call) => call.refuse(error)),
  };
}
