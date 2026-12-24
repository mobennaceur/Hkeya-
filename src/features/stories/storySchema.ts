import { z } from 'zod';

import type { Messages } from '@/i18n/messages/fr';
import { LANGS, LIMITS, REGIONS, THEMES, VISIBILITIES } from '@/lib/domain';

/** Fiche d'une histoire. Les mêmes limites existent dans la base : l'écran prévient, le serveur garantit. */
export const storySchema = (t: Messages) =>
  z
    .object({
      title: z
        .string()
        .trim()
        .min(1, t.fields.required)
        .min(LIMITS.titleMin, t.fields.tooShort(LIMITS.titleMin))
        .max(LIMITS.titleMax, t.fields.tooLong(LIMITS.titleMax)),
      theme: z.enum(THEMES, { error: t.fields.theme }),
      lang: z.enum(LANGS),
      region: z.enum(REGIONS).nullable(),
      place: z.string().trim().max(LIMITS.placeMax, t.fields.tooLong(LIMITS.placeMax)),
      summary: z.string().trim().max(LIMITS.summaryMax, t.fields.tooLong(LIMITS.summaryMax)),
      visibility: z.enum(VISIBILITIES),
      consent: z.boolean(),
    })
    .refine((v) => v.visibility === 'private' || v.consent, {
      path: ['consent'],
      error: t.publish.consentError,
      // Vérifié même si un autre champ manque : toutes les corrections s'affichent d'un coup.
      when: () => true,
    });

export type StoryValues = z.output<ReturnType<typeof storySchema>>;
/** Pendant la saisie, le thème peut encore manquer. */
export type StoryInput = Omit<StoryValues, 'theme'> & { theme: StoryValues['theme'] | null };
