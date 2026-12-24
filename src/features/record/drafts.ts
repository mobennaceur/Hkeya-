import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useSession } from '@/features/auth/session';
import type { Lang, RegionCode, ThemeCode, Visibility } from '@/lib/domain';
import { recordings } from '@/services/recordings';

export interface DraftForm {
  title: string;
  summary: string;
  lang: Lang;
  theme: ThemeCode | null;
  region: RegionCode | null;
  place: string;
  visibility: Visibility;
}

export interface Draft {
  readonly id: string;
  /** Référence dans le coffre des enregistrements. */
  readonly recording: string;
  readonly durationMs: number;
  /** Compte connecté au moment de l'enregistrement. Sans compte, le brouillon attend quiconque se connecte sur cet appareil. */
  readonly userId: string | null;
  /** Question à laquelle la personne répondait, le cas échéant, et son numéro pour la reposer. */
  readonly question: string | null;
  readonly asked: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly form: DraftForm;
  /** Vrai dès que la personne a touché au formulaire : on lui signale alors que son travail est retrouvé. */
  readonly touched: boolean;
}

interface Drafts {
  drafts: readonly Draft[];
  add: (draft: Draft) => void;
  /** Sans effet si le brouillon n'existe plus : une saisie tardive ne ressuscite pas une histoire publiée. */
  patch: (id: string, form: Partial<DraftForm>) => void;
  /** Oublie le brouillon. L'audio est effacé, sauf s'il vient d'être publié. */
  drop: (id: string, keepAudio?: boolean) => Promise<void>;
  /** À la suppression d'un compte : ses brouillons partent avec lui, voix comprises. */
  forget: (userId: string) => Promise<void>;
}

export const DRAFTS_KEY = 'hkeya.drafts';

/** Rien ne se perd : une prise terminée devient aussitôt un brouillon gardé sur l'appareil. */
export const useDrafts = create<Drafts>()(
  persist(
    (set, get) => ({
      drafts: [],
      add: (draft) => set((s) => ({ drafts: [draft, ...s.drafts] })),
      patch: (id, form) =>
        set((s) => ({
          drafts: s.drafts.map((d) =>
            d.id === id
              ? { ...d, form: { ...d.form, ...form }, touched: true, updatedAt: new Date().toISOString() }
              : d,
          ),
        })),
      async drop(id, keepAudio = false) {
        const draft = get().drafts.find((d) => d.id === id);
        set((s) => ({ drafts: s.drafts.filter((d) => d.id !== id) }));
        if (draft && !keepAudio) await recordings.remove(draft.recording).catch(() => undefined);
      },
      async forget(userId) {
        const mine = get().drafts.filter((d) => d.userId === userId);
        for (const draft of mine) await get().drop(draft.id);
      },
    }),
    { name: DRAFTS_KEY, version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Brouillons que la personne présente a le droit de voir : les siens, et ceux enregistrés sans compte. */
export function useMyDrafts(): readonly Draft[] {
  const userId = useSession((s) => s.session?.userId ?? null);
  return useDrafts((s) => s.drafts).filter((d) => !d.userId || d.userId === userId);
}

export const useDraft = (id: string | undefined) => useMyDrafts().find((d) => d.id === id);
