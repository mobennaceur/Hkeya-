import { useState } from 'react';
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

import { IconButton, TextField } from '@/design-system/components';
import { useI18n } from '@/i18n';
import { LIMITS } from '@/lib/domain';

interface FieldProps<T extends FieldValues> {
  control: Control<T, unknown, T>;
  name: FieldPath<T>;
  onSubmit?: () => void;
}

export function NameField<T extends FieldValues>({ control, name }: FieldProps<T>) {
  const { t } = useI18n();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          ref={field.ref}
          label={t.auth.name}
          hint={t.auth.nameHint}
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          autoComplete="nickname"
          textContentType="nickname"
          maxLength={LIMITS.nameMax}
        />
      )}
    />
  );
}

export function EmailField<T extends FieldValues>({ control, name, onSubmit }: FieldProps<T>) {
  const { t } = useI18n();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          ref={field.ref}
          label={t.auth.email}
          icon="mail"
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          onSubmitEditing={onSubmit}
        />
      )}
    />
  );
}

interface PasswordFieldProps<T extends FieldValues> extends FieldProps<T> {
  /** Le mot de passe actuel n'a pas la même aide, ni la même proposition du trousseau, qu'un mot de passe à choisir. */
  purpose?: 'current' | 'create' | 'replace';
}

export function PasswordField<T extends FieldValues>({
  control,
  name,
  onSubmit,
  purpose = 'current',
}: PasswordFieldProps<T>) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const current = purpose === 'current';
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          ref={field.ref}
          label={purpose === 'replace' ? t.auth.newPassword : t.auth.password}
          hint={current ? undefined : t.auth.passwordHint}
          icon="lock"
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          secureTextEntry={!shown}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={current ? 'current-password' : 'new-password'}
          textContentType={current ? 'password' : 'newPassword'}
          onSubmitEditing={onSubmit}
          trailing={
            <IconButton
              icon={shown ? 'eyeOff' : 'eye'}
              size={20}
              color="textFaint"
              label={shown ? t.auth.hidePassword : t.auth.showPassword}
              onPress={() => setShown(!shown)}
              style={{ marginEnd: -12 }}
            />
          }
        />
      )}
    />
  );
}
