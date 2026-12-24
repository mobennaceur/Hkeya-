import { router } from 'expo-router';

import { usePreferences } from '@/features/preferences/store';
import type { fr } from '@/i18n/messages/fr';

import { isMember, useSession } from './session';

export type Reason = keyof typeof fr.auth.why;

/** `resumed` : l'action repart après une connexion, l'écran doit alors confirmer ce qu'il vient de faire. */
type Action = (resumed: boolean) => void;

/** Ce que la personne voulait faire quand on lui a demandé un compte. `held` : elle doit d'abord passer par sa messagerie. */
let pending: { reason: Reason; action: Action; held?: boolean } | null = null;

/** Le temps que l'écran de connexion se retire : une feuille ne peut pas s'ouvrir pendant qu'un écran se ferme. */
const AFTER_CLOSE_MS = 400;

/**
 * Exécute l'action si la personne est connectée. Sinon, l'écran de connexion dit pourquoi il s'affiche,
 * et l'action part toute seule au retour.
 */
export function withAccount(reason: Reason, action: Action) {
  if (useSession.getState().status === 'loading') {
    // Trop tôt pour savoir : on attend la réponse plutôt que d'envoyer un membre créer un compte.
    const stop = useSession.subscribe(({ status }) => {
      if (status === 'loading') return;
      stop();
      withAccount(reason, action);
    });
    return;
  }
  if (isMember()) {
    action(false);
    return;
  }
  pending = { reason, action };
  const { hadAccount } = usePreferences.getState();
  router.navigate({ pathname: hadAccount ? '/auth/sign-in' : '/auth/sign-up', params: { why: reason } });
}

/** Adresse à confirmer, mot de passe à choisir : l'action attend que la personne revienne par ce détour. Celle d'un autre jour s'oublie. */
export function holdPending(why: Reason | undefined) {
  pending = pending?.reason === why && pending ? { ...pending, held: true } : null;
}

/** Au retour de ce détour. Une action abandonnée avant lui n'a pas été retenue : elle ne part pas. */
export const resumeHeld = (): boolean => resumePending(pending?.held ? pending.reason : undefined);

/**
 * Reprend l'action laissée en attente, une seule fois, et dit s'il y en avait une. `why` vient de l'écran de connexion : ouvert depuis le profil,
 * il n'en a pas, et une vieille intention ne se réveille pas.
 */
export function resumePending(why: Reason | undefined): boolean {
  const wanted = pending;
  pending = null;
  if (!wanted || wanted.reason !== why) return false;
  setTimeout(() => {
    if (isMember()) wanted.action(true);
  }, AFTER_CLOSE_MS);
  return true;
}
