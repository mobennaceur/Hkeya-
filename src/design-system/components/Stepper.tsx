import { View } from 'react-native';

import { makeStyles } from '../theme';
import { radius, space } from '../tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface StepperProps {
  /** Valeur affichée, déjà mise en mots. */
  value: string;
  label: string;
  less: string;
  more: string;
  onLess?: () => void;
  onMore?: () => void;
}

/** Une valeur qu'on ajuste par crans : heure de départ, temps passé sur place. */
export function Stepper({ value, label, less, more, onLess, onMore }: StepperProps) {
  const styles = useStyles();
  return (
    <View style={styles.box} role="group" aria-label={label}>
      <IconButton icon="minus" size={20} label={less} feedback="select" disabled={!onLess} onPress={onLess} />
      <Text variant="label" color="title" align="center" style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <IconButton icon="plus" size={20} label={more} feedback="select" disabled={!onMore} onPress={onMore} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: c.surface },
  value: { minWidth: 84, paddingHorizontal: space.xs },
}));
