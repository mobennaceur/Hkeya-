import { z } from 'zod';

import type { Messages } from '@/i18n/messages/fr';
import { oneLine, tidy } from '@/lib/clean';
import { KINDS, LIMITS, REGIONS } from '@/lib/domain';

/** Les mêmes bornes que la base : un envoi accepté ici ne sera pas refusé là-bas. */
export const suggestionSchema = ({ fields }: Messages) =>
  z.object({
    name: z
      .string()
      .transform(oneLine)
      .pipe(
        z
          .string()
          .min(1, fields.required)
          .min(LIMITS.titleMin, fields.tooShort(LIMITS.titleMin))
          .max(LIMITS.titleMax, fields.tooLong(LIMITS.titleMax)),
      ),
    region: z.enum(REGIONS, { error: fields.choose }),
    kind: z.enum(KINDS, { error: fields.choose }),
    text: z
      .string()
      .transform(tidy)
      .pipe(
        z
          .string()
          .min(1, fields.required)
          .min(LIMITS.suggestionMin, fields.tooShort(LIMITS.suggestionMin))
          .max(LIMITS.suggestionMax, fields.tooLong(LIMITS.suggestionMax)),
      ),
  });

export type SuggestionForm = z.infer<ReturnType<typeof suggestionSchema>>;
