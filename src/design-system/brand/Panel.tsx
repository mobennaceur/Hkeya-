import { View } from 'react-native';

import { makeStyles, useColors } from '../theme';
import { radius } from '../tokens';

import { Wordmark } from './Logo';
import { Motif } from './Motif';

/** La marque sur son motif, en tête des écrans de compte. */
export function BrandPanel() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.panel}>
      <Motif color={colors.onBar} />
      <Wordmark height={40} color={colors.onBar} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  panel: {
    height: 128,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.bar,
    overflow: 'hidden',
  },
}));
