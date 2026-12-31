import type { Me, Outing, Suggestion, SuggestionInput, Visit } from '@/lib/domain';

/**
 * Contrat entre l'application et sa source de données.
 * Deux adaptateurs le remplissent : `demo` (cet appareil) et `supabase` (serveur).
 * La même suite de tests vérifie les deux, donc un écran n'a jamais à savoir lequel répond.
 *
 * Tout fonctionne sans compte : ce qui est créé par un visiteur reste sur l'appareil, et le suit dans son compte
 * le jour où il en ouvre un (`adopt`).
 */

export interface Session {
  readonly userId: string;
  readonly email: string;
}

export interface AuthGateway {
  /** Personne connectée sur cet appareil. Répond aussi sans réseau. */
  session(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  /** `confirmEmail` : le serveur attend que la personne ouvre le lien reçu. */
  signUp(input: { name: string; email: string; password: string }): Promise<'signedIn' | 'confirmEmail'>;
  signIn(input: { email: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
  /** `demo` : aucun message ne part, l'écran doit le dire. */
  requestPasswordReset(email: string): Promise<'email' | 'demo'>;
  /** Traite un lien reçu par e-mail. `null` si l'adresse ne concerne pas le compte. */
  acceptLink(url: string): Promise<'recovery' | 'confirmed' | null>;
  setPassword(password: string): Promise<void>;
  deleteAccount(): Promise<void>;
}

export interface NotebookGateway {
  /** Lieux gardés, le dernier en tête. */
  saved(): Promise<readonly string[]>;
  setSaved(placeId: string, on: boolean): Promise<void>;
  /** Lieux visités, la visite la plus récente en tête. Un lieu n'y figure qu'une fois. */
  visits(): Promise<readonly Visit[]>;
  saveVisit(visit: Visit): Promise<void>;
  removeVisit(placeId: string): Promise<void>;
}

export interface OutingsGateway {
  list(): Promise<readonly Outing[]>;
  /** Crée ou remplace. La même sortie envoyée deux fois n'en fait qu'une. */
  save(outing: Outing): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface SuggestionsGateway {
  mine(): Promise<readonly Suggestion[]>;
  /** Demande un compte quand la source est un serveur : une proposition doit pouvoir recevoir une réponse. */
  send(id: string, input: SuggestionInput): Promise<void>;
  withdraw(id: string): Promise<void>;
}

export interface PeopleGateway {
  /** `null` sans compte. */
  me(): Promise<Me | null>;
  rename(name: string): Promise<void>;
}

/** Commandes propres à la démonstration, absentes en production. */
export interface DemoControls {
  offline(): boolean;
  setOffline(on: boolean): void;
}

export interface Backend {
  readonly kind: 'demo' | 'supabase';
  /** Échoue si la source de données ne répond pas. */
  ping(): Promise<void>;
  readonly auth: AuthGateway;
  readonly notebook: NotebookGateway;
  readonly outings: OutingsGateway;
  readonly suggestions: SuggestionsGateway;
  readonly people: PeopleGateway;
  /** Verse dans le compte ouvert ce que l'appareil gardait sans compte. Rend le nombre d'éléments repris. */
  adopt(): Promise<number>;
  /** Efface tout ce que HKEYA garde sur cet appareil. */
  wipe(): Promise<void>;
  readonly demo?: DemoControls;
}
