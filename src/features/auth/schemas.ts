import { z } from 'zod';

import type { Messages } from '@/i18n/messages/fr';
import { LIMITS } from '@/lib/domain';

/** Règles de saisie, avec des messages dans la langue de l'interface. Le serveur applique les siennes en plus. */
export const nameRule = (t: Messages) =>
  z
    .string()
    .trim()
    .min(1, t.fields.required)
    .min(LIMITS.nameMin, t.fields.tooShort(LIMITS.nameMin))
    .max(LIMITS.nameMax, t.fields.tooLong(LIMITS.nameMax));

const emailRule = (t: Messages) => z.string().trim().min(1, t.fields.required).pipe(z.email(t.fields.email));

const passwordRule = (t: Messages) =>
  z
    .string()
    .min(1, t.fields.required)
    .min(LIMITS.passwordMin, t.fields.tooShort(LIMITS.passwordMin))
    .max(72, t.fields.tooLong(72))
    .regex(/\d/, t.fields.digit);

export const signInSchema = (t: Messages) =>
  z.object({ email: emailRule(t), password: z.string().min(1, t.fields.required) });
export const signUpSchema = (t: Messages) =>
  z.object({ name: nameRule(t), email: emailRule(t), password: passwordRule(t) });
export const emailSchema = (t: Messages) => z.object({ email: emailRule(t) });
export const newPasswordSchema = (t: Messages) => z.object({ password: passwordRule(t) });
