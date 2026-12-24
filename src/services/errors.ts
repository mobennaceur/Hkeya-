import type { Messages } from '@/i18n/messages/fr';

/** Toutes les pannes que l'interface sait expliquer. Les adaptateurs traduisent leurs erreurs vers ces codes. */
export type ErrorCode =
  | 'network' | 'credentials' | 'emailTaken' | 'emailNotConfirmed' | 'weakPassword' | 'tooMany' | 'linkExpired'
  | 'authRequired' | 'notFound' | 'forbidden' | 'audio' | 'storage' | 'dailyLimit' | 'nameReserved' | 'unknown'; // prettier-ignore

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, detail?: string, options?: { cause?: unknown }) {
    super(detail ?? code, options);
    this.name = 'AppError';
    this.code = code;
  }
}

export const isAppError = (error: unknown, code?: ErrorCode): error is AppError =>
  error instanceof AppError && (code === undefined || error.code === code);

/** Phrase à montrer à la personne. Le détail technique reste dans l'erreur. */
export function messageOf(error: unknown, t: Messages): string {
  if (!isAppError(error)) return t.errors.unknown;
  switch (error.code) {
    case 'linkExpired':
      return t.auth.linkExpired;
    case 'nameReserved':
      return t.fields.nameReserved;
    default:
      return t.errors[error.code];
  }
}
