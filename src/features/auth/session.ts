import { create } from 'zustand';

import { dropUnsentOutings } from '@/features/outings/queries';
import { usePreferences } from '@/features/preferences/store';
import { backend, type Session } from '@/services';
import { keys, persister, queryClient } from '@/services/query';

interface SessionState {
  /** `loading` : on ne sait pas encore, aucun écran ne doit afficher « connecte-toi ». */
  status: 'loading' | 'guest' | 'member';
  session: Session | null;
}

export const useSession = create<SessionState>()(() => ({ status: 'loading', session: null }));

export const useIsMember = () => useSession((s) => s.status === 'member');

/** Efface ce qui a été reçu pour un compte, en mémoire et sur l'appareil. Les écrans repartent chercher leur contenu. */
function forgetAccount() {
  dropUnsentOutings();
  void queryClient.resetQueries({ queryKey: keys.me });
  void persister.removeClient();
  usePreferences.getState().set({ seen: [] });
}

/** Un visiteur ouvre un compte : ses sorties et son carnet le suivent, sans rien lui demander. */
async function bringAlong() {
  await backend.adopt().catch(() => 0);
  await queryClient.invalidateQueries({ queryKey: keys.me });
}

function apply(session: Session | null) {
  const before = useSession.getState();
  useSession.setState({ status: session ? 'member' : 'guest', session });
  if (session) usePreferences.getState().set({ hadAccount: true });

  if (before.status === 'loading') {
    // Compte resté ouvert : on finit ce qu'une coupure aurait interrompu.
    if (session) void bringAlong();
    return;
  }
  if (before.session?.userId === session?.userId) return;
  if (before.session) forgetAccount();
  if (session) void bringAlong();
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
