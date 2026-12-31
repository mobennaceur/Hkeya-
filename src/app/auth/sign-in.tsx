import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { AuthFrame } from '@/features/auth/components/AuthFrame';
import { EmailField, PasswordField } from '@/features/auth/components/fields';
import { signInSchema } from '@/features/auth/schemas';
import { useLeaveAuth } from '@/features/auth/useLeaveAuth';
import { useI18n } from '@/i18n';
import { useOnScreen } from '@/lib/useOnScreen';
import { backend } from '@/services';

export default function SignIn() {
  const { t } = useI18n();
  const form = useForm({
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
    resolver: zodResolver(signInSchema(t)),
  });
  const onScreen = useOnScreen();
  const leave = useLeaveAuth();
  const signIn = useMutation({
    mutationFn: backend.auth.signIn,
    // Un mot de passe ne reste pas en mémoire une fois l'écran fermé.
    gcTime: 0,
    onSuccess: () => {
      if (onScreen()) leave();
    },
  });
  const submit = form.handleSubmit((values) => signIn.mutate(values));
  return (
    <AuthFrame title={t.auth.signInTitle}>
      <EmailField control={form.control} name="email" />
      <PasswordField control={form.control} name="password" onSubmit={() => void submit()} />
      <Button wide title={t.auth.signIn} loading={signIn.isPending} onPress={() => void submit()} />
      <View style={styles.links}>
        <Button
          compact
          kind="quiet"
          flush="start"
          title={t.auth.forgot}
          onPress={() => router.navigate('/auth/forgot')}
        />
        <Button
          compact
          kind="quiet"
          flush="end"
          title={t.auth.signUp}
          onPress={() => router.replace('/auth/sign-up')}
        />
      </View>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm },
});
