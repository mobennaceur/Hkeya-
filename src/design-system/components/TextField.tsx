import { type ReactNode, type Ref, useState } from 'react';
import { Platform, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';

import { usePreferences } from '@/features/preferences/store';
import { scriptOf, useI18n } from '@/i18n';

import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { makeStyles, useColors } from '../theme';
import { fonts, radius, space, TEXT_SCALES } from '../tokens';

import { Text } from './Text';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'placeholder'> {
  ref?: Ref<TextInputInstance>;
  /** Toujours visible : un texte grisé dans le champ ne remplace pas une étiquette. */
  label: string;
  /** Étiquette lue mais non affichée, pour la recherche. */
  labelHidden?: boolean;
  hint?: string;
  example?: string;
  error?: string;
  icon?: IconName;
  trailing?: ReactNode;
  counter?: string;
}

export function TextField({
  ref,
  label,
  labelHidden,
  hint,
  example,
  error,
  icon,
  trailing,
  counter,
  value,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const styles = useStyles();
  const colors = useColors();
  const { isRTL, script } = useI18n();
  const scale = TEXT_SCALES[usePreferences((s) => s.textScale)];
  const [focused, setFocused] = useState(false);
  const written = value
    ? scriptOf(value)
    : rest.keyboardType === 'email-address' || rest.secureTextEntry
      ? 'latin'
      : script;
  const textIsRTL = written === 'arabic';

  return (
    <View style={styles.wrap}>
      {labelHidden ? null : (
        <View style={styles.labelRow}>
          {/* Le champ porte déjà ce nom : un lecteur d'écran ne doit pas l'entendre deux fois. */}
          <Text variant="label" aria-hidden>
            {label}
          </Text>
          {counter ? (
            <Text variant="small" color="textFaint">
              {counter}
            </Text>
          ) : null}
        </View>
      )}
      <View style={[styles.box, multiline && styles.boxTall, focused && styles.focused, !!error && styles.invalid]}>
        {icon ? <Icon name={icon} size={20} color={colors.textFaint} /> : null}
        <TextInput
          ref={ref}
          value={value}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={!!error}
          placeholder={example}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accent}
          maxFontSizeMultiplier={1.6}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            multiline && styles.inputTall,
            { fontSize: 16 * scale, textAlign: isRTL ? 'right' : 'left', writingDirection: textIsRTL ? 'rtl' : 'ltr' },
            Platform.OS === 'web' && webInput,
          ]}
          {...rest}
        />
        {trailing}
      </View>
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Icon name="alert" size={16} color={colors.danger} />
          <Text variant="small" color="danger" style={styles.messageText}>
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="small" color="textSoft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Le cadre porte déjà l'état actif : on retire le halo du navigateur sur le champ lui-même. */
const webInput = { outlineStyle: 'none' } as object;

const useStyles = makeStyles((c) => ({
  wrap: { gap: space.xs + 2, alignSelf: 'stretch' },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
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
  boxTall: { alignItems: 'flex-start', paddingVertical: space.sm },
  focused: { borderColor: c.accent, borderWidth: 2, paddingHorizontal: space.md + 1.5 },
  invalid: { borderColor: c.danger },
  input: { flex: 1, minWidth: 0, paddingVertical: space.md, fontFamily: fonts.regular, color: c.text },
  inputTall: { minHeight: 88, textAlignVertical: 'top', paddingVertical: space.xs },
  message: { flexDirection: 'row', gap: space.xs + 2, alignItems: 'flex-start' },
  messageText: { flex: 1 },
}));
