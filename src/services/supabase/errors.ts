import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { onlineManager } from '@tanstack/react-query';

import { AppError, type ErrorCode, isAppError } from '../errors';

const AUTH_CODES: Record<string, ErrorCode> = {
  invalid_credentials: 'credentials',
  user_already_exists: 'emailTaken',
  email_exists: 'emailTaken',
  email_not_confirmed: 'emailNotConfirmed',
  weak_password: 'weakPassword',
  same_password: 'weakPassword',
  over_request_rate_limit: 'tooMany',
  over_email_send_rate_limit: 'tooMany',
  otp_expired: 'linkExpired',
  flow_state_expired: 'linkExpired',
  flow_state_not_found: 'linkExpired',
  bad_code_verifier: 'linkExpired',
  session_not_found: 'authRequired',
  session_expired: 'authRequired',
};

interface ServerError {
  code?: string;
  message?: string;
  status?: number;
  statusCode?: string | number;
}

/** Traduit une erreur Supabase (réseau, compte, base, stockage) vers les codes de l'application. */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (isAuthError(error)) {
    if (isAuthRetryableFetchError(error)) return new AppError('network', error.message, { cause: error });
    return new AppError(AUTH_CODES[error.code ?? ''] ?? (error.status === 429 ? 'tooMany' : 'unknown'), error.message, {
      cause: error,
    });
  }
  const e = (error ?? {}) as ServerError;
  const message = e.message ?? '';
  const status = Number(e.status ?? e.statusCode ?? 0);
  const code: ErrorCode =
    /fetch|network|timed? ?out|abort/i.test(message) && !status
      ? 'network'
      : message.includes('daily_limit')
        ? 'dailyLimit'
        : message.includes('too_many')
          ? 'tooMany'
          : message.includes('name_not_ours')
            ? 'nameReserved'
            : e.code === 'PGRST116' || status === 404
              ? 'notFound'
              : e.code === '42501' || status === 401 || status === 403
                ? 'forbidden'
                : status === 413
                  ? 'storage'
                  : 'unknown';
  return new AppError(code, message, { cause: error });
}

/** Réseau coupé : on le dit tout de suite, au lieu d'attendre les essais répétés d'une session à renouveler. */
export function requireNetwork() {
  if (!onlineManager.isOnline()) throw new AppError('network');
}

/** Attend une réponse Supabase et lève l'erreur traduite, au lieu de la laisser passer en silence. */
export async function unwrap<R extends { data: unknown; error: unknown }>(
  request: PromiseLike<R>,
): Promise<NonNullable<Extract<R, { error: null }>['data']>> {
  requireNetwork();
  let result: R;
  try {
    result = await request;
  } catch (error) {
    throw toAppError(error);
  }
  if (result.error) throw toAppError(result.error);
  return result.data as NonNullable<Extract<R, { error: null }>['data']>;
}
