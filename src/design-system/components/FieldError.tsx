import { StyleSheet, View } from 'react-native';

import { Icon } from '../icons/Icon';
import { useColors } from '../theme';
import { space } from '../tokens';

import { Text } from './Text';

/** Ce qui manque dans un champ : une icône et des mots, jamais la couleur seule. */
export function FieldError({ children }: { children: string | undefined }) {
  const colors = useColors();
  if (!children) return null;
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Icon name="alert" size={16} color={colors.danger} />
      <Text variant="small" color="danger" style={styles.words}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs + 2, alignItems: 'center' },
  words: { flex: 1 },
});
