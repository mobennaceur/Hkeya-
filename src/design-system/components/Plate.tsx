import { View } from 'react-native';

import { makeStyles } from '../theme';
import { radius, space } from '../tokens';

import { Text } from './Text';

/** Un lieu = une plaque de rue émaillée, filet bleu et coins à peine arrondis. */
export function Plate({ children, second, selected }: { children: string; second?: string; selected?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.outer, selected && styles.selected]}>
      <View style={styles.inner}>
        <Text variant={second ? 'smallStrong' : 'tab'} color="plateText" align="center" numberOfLines={1} content>
          {children}
        </Text>
        {second ? (
          <Text variant="tab" color="plateText" align="center" numberOfLines={1} content>
            {second}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  outer: {
    borderRadius: radius.plate,
    borderWidth: 1.5,
    borderColor: c.plateLine,
    backgroundColor: c.plate,
    padding: 1.5,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  selected: { backgroundColor: c.surfaceSoft, borderWidth: 2.5, padding: 0.5 },
  inner: {
    borderRadius: radius.plate - 3,
    borderWidth: 0.75,
    borderColor: c.plateLine,
    paddingHorizontal: space.sm - 1,
    paddingVertical: 1,
  },
}));
