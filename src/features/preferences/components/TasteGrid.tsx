import { View } from 'react-native';

import { Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { placeById } from '@/features/places/catalogue';
import { Picture } from '@/features/places/components/Picture';
import { useI18n } from '@/i18n';
import { type Kind, KINDS } from '@/lib/domain';

import { usePreferences } from '../store';

/** Un lieu connu pour chaque envie : on choisit sur image, pas sur un mot. */
const FACES: Record<Kind, string> = {
  sea: 'kerkennah',
  village: 'sidi-bou-said',
  heritage: 'el-jem',
  nature: 'ichkeul',
  desert: 'douz',
  craft: 'nabeul',
};

/** Six envies en images. On en choisit autant qu'on veut, ou aucune. */
export function TasteGrid() {
  const styles = useStyles();
  const colors = useColors();
  const { t, kind } = useI18n();
  const tastes = usePreferences((s) => s.tastes);
  const toggle = usePreferences((s) => s.toggleTaste);
  return (
    <View role="group" aria-label={t.onboarding.tasteTitle} style={styles.grid}>
      {KINDS.map((code) => {
        const on = tastes.includes(code);
        return (
          <Touchable
            key={code}
            accessibilityRole="checkbox"
            aria-checked={on}
            label={kind(code)}
            feedback="select"
            onPress={() => toggle(code)}
            style={styles.cell}
          >
            <Picture band small place={placeById(FACES[code])!} style={styles.face} />
            <View style={styles.cellWords}>
              <Text variant="label" color="title" numberOfLines={1} style={styles.fill}>
                {kind(code)}
              </Text>
              <View style={[styles.mark, on && styles.markOn]}>
                {on ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}
              </View>
            </View>
          </Touchable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { flexBasis: '46%', flexGrow: 1, borderRadius: radius.card, backgroundColor: c.surface, overflow: 'hidden' },
  face: { height: 112 },
  cellWords: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md },
  mark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { backgroundColor: c.primary, borderColor: c.primary },
}));
