import { Children, createContext, isValidElement, type ReactNode, use } from 'react';
import { View } from 'react-native';

import { useI18n } from '@/i18n';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { radius, space } from '../tokens';

import { Text, type TextColor } from './Text';
import { Touchable } from './Touchable';

/** Vrai pour une ligne qui en suit une autre : elle porte alors le filet qui les sépare. */
const Follows = createContext(false);

/** Des lignes l'une sous l'autre, un filet entre deux. Rien au-dessus de la première, rien sous la dernière. */
export function Rows({ children }: { children: ReactNode }) {
  return (
    <View>
      {Children.toArray(children).map((child, index) => (
        <Follows value={index > 0} key={isValidElement(child) ? child.key : index}>
          {child}
        </Follows>
      ))}
    </View>
  );
}

interface RowProps {
  title: string;
  hint?: string;
  value?: string;
  icon?: IconName;
  color?: TextColor;
  onPress?: () => void;
  /** Remplace le chevron ; `null` pour une action qui ne mène à aucun écran. */
  trailing?: ReactNode;
}

/** Ligne de réglage ou de menu. Le chevron n'apparaît que si la ligne mène quelque part. */
export function Row({ title, hint, value, icon, color = 'text', onPress, trailing }: RowProps) {
  const styles = useStyles();
  const colors = useColors();
  const { join } = useI18n();
  const line = use(Follows) && styles.line;
  const content = (
    <>
      {icon ? <Icon name={icon} size={22} color={colors[color]} /> : null}
      <View style={styles.words}>
        <Text variant="label" color={color}>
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
    <Touchable label={join(title, value, hint)} onPress={onPress} style={[styles.row, line]}>
      {content}
    </Touchable>
  ) : (
    <View style={[styles.row, line]}>{content}</View>
  );
}

interface SwitchRowProps {
  title: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Interrupteur : toute la ligne répond, et le dessin est le même sur les trois plateformes, dans les deux sens de lecture. */
export function SwitchRow({ title, hint, value, onChange }: SwitchRowProps) {
  const styles = useStyles();
  const { join } = useI18n();
  const line = use(Follows) && styles.line;
  return (
    <Touchable
      accessibilityRole="switch"
      aria-checked={value}
      label={join(title, hint)}
      feedback="select"
      onPress={() => onChange(!value)}
      style={[styles.row, line]}
    >
      <View style={styles.words}>
        <Text variant="label">{title}</Text>
        {hint ? (
          <Text variant="small" color="textSoft">
            {hint}
          </Text>
        ) : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.thumb, value && styles.thumbOn]} />
      </View>
    </Touchable>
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
  /** `null` : rien n'est encore choisi. */
  selected: T | readonly T[] | null;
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
      {options.map((option, index) => {
        const on = isOn(option.value);
        return (
          <Touchable
            key={String(option.value)}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            aria-checked={on}
            label={join(option.title, option.hint)}
            feedback="select"
            onPress={() => onSelect(option.value)}
            style={[styles.row, index > 0 && styles.line]}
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

/** Groupe de lignes sous un titre. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <Rows>{children}</Rows>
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
  },
  line: { borderTopWidth: 1, borderTopColor: c.line },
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
  track: {
    width: 52,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.control,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  trackOn: { backgroundColor: c.primary, borderColor: c.primary },
  thumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: c.control },
  thumbOn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignSelf: 'flex-end',
    backgroundColor: c.onPrimary,
    marginEnd: -2,
  },
  markSquare: { borderRadius: 7 },
  markOn: { backgroundColor: c.primary, borderColor: c.primary },
}));
