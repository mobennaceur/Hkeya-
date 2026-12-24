import { act, screen, userEvent, waitFor } from '@testing-library/react-native';

import { useToast } from '@/design-system/components/toast';
import { useSession } from '@/features/auth/session';
import { useDrafts } from '@/features/record/drafts';
import { LOCALES } from '@/i18n';
import type { PublishInput } from '@/services';
import { backend } from '@/services';
import { recordings } from '@/services/recordings';

export const { messages: fr } = LOCALES.fr;

export const button = (name: string | RegExp) => screen.findByRole('button', { name });
export const radio = (name: string | RegExp) => screen.findByRole('radio', { name });
export const press = async (element: Promise<Parameters<typeof userEvent.press>[0]>) => userEvent.press(await element);
export const type = async (label: string, text: string) => userEvent.type(await screen.findByLabelText(label), text);

/** Une ligne annonce tout ce qu'elle montre : « Moi uniquement, Elle reste dans ton profil. » */
export const startingWith = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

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

/** Un serveur lent : chaque réponse attend que l'essai la laisse passer ou la refuse. */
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

export const router = () => jest.requireActual('expo-router').router as (typeof import('expo-router'))['router'];
export const go = (href: string) => act(async () => router().push(href as never));

/** Une prise déjà enregistrée, comme si la personne venait d'appuyer sur « Terminer ». */
export async function draft(over = {}, { id = 'prise-1', userId = null as string | null } = {}) {
  const now = new Date().toISOString();
  const recording = await recordings.keep('file:///prise.m4a', id);
  await act(async () =>
    useDrafts.getState().add({
      id, recording, durationMs: 9000, userId, question: null, asked: null, createdAt: now, updatedAt: now, touched: false,
      form: { title: '', summary: '', lang: 'fr', theme: null, region: null, place: '', visibility: 'public', ...over },
    }),
  ); // prettier-ignore
}

let takes = 0;
export const publish = async (over: Partial<PublishInput> = {}) =>
  backend.stories.publish({
    recording: await recordings.keep('file:///prise.m4a', `essai-${takes++}`),
    durationMs: 42_000, title: 'La radio sur le toit', summary: '', lang: 'fr', theme: 'koura', region: null, place: '', visibility: 'public',
    ...over,
  }); // prettier-ignore
