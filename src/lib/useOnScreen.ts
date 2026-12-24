import { useNavigation } from 'expo-router';

/**
 * Dit, à l'arrivée d'une réponse, si la personne est toujours sur l'écran qui l'attendait.
 * Partie entre-temps, elle ne doit pas être conduite ailleurs, ni voir se fermer l'écran où elle se trouve.
 */
export function useOnScreen(): () => boolean {
  const navigation = useNavigation();
  return () => navigation.isFocused();
}
