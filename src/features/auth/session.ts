import { create } from 'zustand';

import { usePreferences } from '@/features/preferences/store';
import { backend, type Session } from '@/services';
import { keys, persister, queryClient } from '@/services/query';

interface SessionState {
  /** `loading` : on ne sait pas encore, aucun écran ne doit afficher « connecte-toi ». */
  status: 'loading' | 'guest' | 'member';
  session: Session | null;
}

export const useSession = create<SessionState>()(() => ({ status: 'loading', session: null }));

/**
 * À appeler au départ d'une demande : dit, à l'arrivée, si c'est toujours la même personne. Le téléphone a pu changer
 * de mains entre-temps, et la réponse de l'une n'a rien à faire dans les listes de l'autre.
 */
export function sameAccount(): () => boolean {
  const asked = useSession.getState().session?.userId;
  return () => useSession.getState().session?.userId === asked;
}

export const isMember = () => useSession.getState().status === 'member';
export const useIsMember = () => useSession((s) => s.status === 'member');

/** Efface ce qui a été reçu pour un compte, en mémoire et sur l'appareil. Les listes affichées repartent chercher leur contenu. */
function forgetAccount() {
  queryClient.removeQueries({ queryKey: keys.me });
  queryClient.removeQueries({ queryKey: keys.picks });
  // Une liste publique peut contenir une histoire privée de ce compte, ou trahir la liste des personnes qu'il bloque.
  void queryClient.resetQueries({ queryKey: keys.stories });
  void queryClient.resetQueries({ queryKey: keys.tellers });
  void persister.removeClient();
  usePreferences.getState().set({ lastPublish: {} });
}

function apply(session: Session | null) {
  const before = useSession.getState();
  useSession.setState({ status: session ? 'member' : 'guest', session });
  if (session) usePreferences.getState().set({ hadAccount: true });

  if (before.status === 'loading') {
    // Session terminée pendant que l'application était fermée : la copie gardée sur l'appareil parle encore de ce compte.
    if (!session && queryClient.getQueryCache().find({ queryKey: keys.me, exact: false })) forgetAccount();
    return;
  }
  if (before.session?.userId === session?.userId) return;
  if (before.session) forgetAccount();
  else {
    // Un visiteur devient membre : ses listes restent à l'écran et se mettent à jour derrière.
    void queryClient.invalidateQueries({ queryKey: keys.stories });
    void queryClient.invalidateQueries({ queryKey: keys.tellers });
  }
}

/** À appeler une fois, quand le cache est relu. Une session illisible vaut une session absente. */
export function watchSession(): () => void {
  const stop = backend.auth.onChange(apply);
  backend.auth
    .session()
    .then(apply)
    .catch(() => apply(null));
  return stop;
}
