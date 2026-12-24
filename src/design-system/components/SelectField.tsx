import { useState } from 'react';
import { View } from 'react-native';

import { useI18n } from '@/i18n';

import { Icon } from '../icons/Icon';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { type Option, Options } from './Rows';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { Touchable } from './Touchable';

interface SelectFieldProps<T> {
  label: string;
  options: readonly Option<T>[];
  selected: T;
  onSelect: (value: T) => void;
}

/** Liste longue : la valeur choisie reste visible, le choix s'ouvre dans une feuille. */
export function SelectField<T extends string | null>({ label, options, selected, onSelect }: SelectFieldProps<T>) {
  const styles = useStyles();
  const colors = useColors();
  const { join } = useI18n();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === selected)?.title ?? '';
  return (
    <View style={styles.wrap}>
      <Text variant="label">{label}</Text>
      <Touchable label={join(label, current)} aria-haspopup="dialog" onPress={() => setOpen(true)} style={styles.box}>
        <Text style={styles.value}>{current}</Text>
        <Icon name="down" size={20} color={colors.textFaint} />
      </Touchable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <Options
          label={label}
          options={options}
          selected={selected}
          onSelect={(value) => {
            onSelect(value);
            setOpen(false);
          }}
        />
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: space.xs + 2, alignSelf: 'stretch' },
  box: {
    minHeight: 52,
    borderRadius: radius.field,
    borderWidth: 1.5,
    borderColor: c.control,
    backgroundColor: c.surface,
    paddingHorizontal: space.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  value: { flex: 1 },
}));
