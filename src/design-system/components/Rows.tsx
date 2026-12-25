import { type ReactNode } from 'react';
import { I18nManager, Platform, Switch, View } from 'react-native';

import { useI18n } from '@/i18n';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { Text, type TextColor } from './Text';
import { Touchable } from './Touchable';

interface RowProps {
  title: string;
  hint?: string;
  value?: string;
  icon?: IconName;
  color?: TextColor;
  onPress?: () => void;
  /** Remplace le chevron ; `null` pour une action qui ne mène à aucun écran. */
  trailing?: ReactNode;
  /** La commande de droite porte déjà le titre : un lecteur d'écran ne doit pas l'entendre deux fois. */
  titleSpoken?: boolean;
}

/** Ligne de réglage ou de menu. Le chevron n'apparaît que si la ligne mène quelque part. */
export function Row({ title, hint, value, icon, color = 'text', onPress, trailing, titleSpoken }: RowProps) {
  const styles = useStyles();
  const colors = useColors();
  const { join } = useI18n();
  const content = (
    <>
      {icon ? <Icon name={icon} size={22} color={colors[color]} /> : null}
      <View style={styles.words}>
        <Text variant="label" color={color} aria-hidden={titleSpoken}>
          {title}
        </Text>
        {hint ? (
          <Text variant="small" color="textSoft">
            {hint}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="small" color="textSoft" align="end" style={styles.value}>
          {value}
        </Text>
      ) : null}
      {trailing !== undefined ? (
        trailing
      ) : onPress && !icon ? (
        <Icon name="forward" size={18} color={colors.textFaint} />
      ) : null}
    </>
  );
  return onPress ? (
    <Touchable label={join(title, value, hint)} onPress={onPress} style={styles.row}>
      {content}
    </Touchable>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

/** L'interrupteur d'Android porte sa propre marge : sans ce rappel, il resterait en retrait des cases à cocher. */
const FLUSH = Platform.OS === 'android' && { marginEnd: -space.sm };

export function SwitchRow({
  title,
  hint,
  value,
  onChange,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const colors = useColors();
  const { isRTL } = useI18n();
  // iOS dessine l'interrupteur dans le sens de la langue du téléphone. Un visiteur qui lit l'arabe sur un téléphone en français
  // verrait « éteint » là où il attend « allumé » : on le retourne quand les deux sens diffèrent.
  const mirrored = Platform.OS === 'ios' && isRTL !== I18nManager.isRTL;
  return (
    <Row
      title={title}
      hint={hint}
      titleSpoken
      trailing={
        <Switch
          style={[mirrored && { transform: [{ scaleX: -1 }] }, FLUSH]}
          accessibilityLabel={title}
          value={value}
          onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.control }}
          thumbColor={colors.onBar}
          ios_backgroundColor={colors.control}
          {...(Platform.OS === 'web' ? ({ activeThumbColor: colors.onBar } as object) : null)}
        />
      }
    />
  );
}

export interface Option<T> {
  value: T;
  title: string;
  hint?: string;
  picture?: ReactNode;
}

interface OptionsProps<T> {
  label: string;
  options: readonly Option<T>[];
  selected: T | readonly T[];
  onSelect: (value: T) => void;
  multiple?: boolean;
}

/** Choix unique ou multiple, avec la coche à droite (à gauche en arabe). */
export function Options<T extends string | number | null>({
  label,
  options,
  selected,
  onSelect,
  multiple,
}: OptionsProps<T>) {
  const styles = useStyles();
  const colors = useColors();
  const { join } = useI18n();
  const isOn = (value: T) => (Array.isArray(selected) ? selected.includes(value) : selected === value);
  return (
    <View role={multiple ? 'group' : 'radiogroup'} aria-label={label}>
      {options.map((option) => {
        const on = isOn(option.value);
        return (
          <Touchable
            key={String(option.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            aria-checked={on}
            label={join(option.title, option.hint)}
            feedback="select"
            onPress={() => onSelect(option.value)}
            style={styles.row}
          >
            {option.picture}
            <View style={styles.words}>
              <Text variant="label">{option.title}</Text>
              {option.hint ? (
                <Text variant="small" color="textSoft">
                  {option.hint}
                </Text>
              ) : null}
            </View>
            <View style={[styles.mark, multiple && styles.markSquare, on && styles.markOn]}>
              {on ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}
            </View>
          </Touchable>
        );
      })}
    </View>
  );
}

/** Groupe de lignes sous un titre, séparées par un simple filet, comme les joints d'un carrelage. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: space.xs },
  row: {
    minHeight: 56,
    paddingVertical: space.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  words: { flex: 1, gap: 1 },
  value: { maxWidth: '45%' },
  mark: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markSquare: { borderRadius: 7 },
  markOn: { backgroundColor: c.primary, borderColor: c.primary },
}));
