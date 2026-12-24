import { ActivityIndicator, View } from 'react-native';

/** Attente. Dans une commande, c'est elle qui parle : le symbole reste muet. Seul sur l'écran, il porte une étiquette. */
export function Spinner({ color, label }: { color: string; label?: string }) {
  return (
    <View aria-hidden={!label}>
      <ActivityIndicator size="small" color={color} accessibilityLabel={label} />
    </View>
  );
}
