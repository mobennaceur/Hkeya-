import { type Ref } from 'react';
import { Platform, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';

import { usePreferences } from '@/features/preferences/store';
import { scriptOf, useI18n } from '@/i18n';

import { Icon } from '../icons/Icon';
import { makeStyles, useColors } from '../theme';
import { fonts, radius, space, TEXT_SCALES, type } from '../tokens';

import { IconButton } from './IconButton';

interface SearchFieldProps extends Omit<TextInputProps, 'style' | 'placeholder' | 'value' | 'onChangeText'> {
  ref?: Ref<TextInputInstance>;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
}

/** Champ de recherche : une pastille blanche, et de quoi effacer dès qu'il y a quelque chose à effacer. */
export function SearchField({ ref, label, value, onChangeText, ...rest }: SearchFieldProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t, isRTL, script } = useI18n();
  const scale = TEXT_SCALES[usePreferences((s) => s.textScale)];
  return (
    <View style={styles.box}>
      <Icon name="search" size={21} color={colors.title} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={1.4}
        autoCorrect={false}
        returnKeyType="search"
        enterKeyHint="search"
        style={[
          styles.input,
          {
            fontSize: type.body.fontSize * scale,
            textAlign: isRTL ? 'right' : 'left',
            writingDirection: (value ? scriptOf(value) : script) === 'arabic' ? 'rtl' : 'ltr',
          },
          Platform.OS === 'web' && webInput,
        ]}
        {...rest}
      />
      {value ? <IconButton icon="close" size={20} label={t.actions.clear} onPress={() => onChangeText('')} /> : null}
    </View>
  );
}

const webInput = { outlineStyle: 'none' } as object;

const useStyles = makeStyles((c) => ({
  box: {
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    paddingStart: space.lg,
    paddingEnd: space.xxs,
  },
  input: { flex: 1, minWidth: 0, height: 50, fontFamily: fonts.regular, color: c.text },
}));
