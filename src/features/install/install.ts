/** Ce que la version web peut proposer pour s'installer. L'application du téléphone, elle, est déjà installée. */
export type Install =
  /** iPhone et iPad : la personne passe par le menu Partager, avec les mots que son téléphone affiche. */
  | { kind: 'steps'; behindDots: boolean; share: string; home: string; add: string }
  /** Android et ordinateur : le navigateur ouvre lui-même sa question. Vrai si la personne accepte. */
  | { kind: 'prompt'; ask: () => Promise<boolean> };

export const useInstall = (): Install | null => null;

/** Version web ouverte depuis son icône, sans les boutons du navigateur. */
export const installed = (): boolean => false;

/** Grandes images déjà gardées par le navigateur, donc visibles sans réseau. Dans l'application du téléphone, elles le sont toujours. */
export interface Offline {
  readonly kept: number;
  readonly all: number;
  /** Cette ouverture est déjà venue du téléphone lui-même : la prochaine le pourra aussi, réseau ou pas. */
  readonly proven: boolean;
}
export const useOffline = (): Offline | null => null;

/** La version web se met à jour toute seule ; l'application du téléphone passe par son magasin. */
export const watchUpdates = (): (() => void) => () => undefined;

/** Couleur de la barre d'état, et fin de l'écran de démarrage, dans un navigateur. */
export const paintBrowser = (_background: string): void => undefined;
export const liftSplash = (): void => undefined;
