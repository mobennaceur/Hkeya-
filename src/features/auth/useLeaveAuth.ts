import { router, useNavigation } from 'expo-router';

/**
 * Referme d'un coup tous les écrans de compte ouverts, et rend la page d'où l'on venait : retour ne doit plus mener à
 * « Connexion » une fois connecté. Arrivée par un lien, l'application n'a rien dessous : direction le carnet.
 */
export function useLeaveAuth(): () => void {
  const navigation = useNavigation();
  return () => {
    const routes = navigation.getState()?.routes ?? [];
    const below = routes.findLastIndex((route) => !route.name.startsWith('auth/'));
    if (below < 0) router.replace('/notebook');
    else if (below < routes.length - 1) router.dismiss(routes.length - 1 - below);
  };
}
