import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { AuthFrame } from '@/features/auth/components/AuthFrame';
import { EmailField, PasswordField } from '@/features/auth/components/fields';
import { type Reason, resumePending } from '@/features/auth/gate';
import { signInSchema } from '@/features/auth/schemas';
import { useLeaveAuth } from '@/features/auth/useLeaveAuth';
import { useI18n } from '@/i18n';
import { useOnScreen } from '@/lib/useOnScreen';
import { backend } from '@/services';

export default function SignIn() {
  const { t } = useI18n();
  const { why } = useLocalSearchParams<{ why?: Reason }>();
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
      // Écran fermé pendant l'envoi : la personne est connectée, mais elle a renoncé à ce qu'elle voulait faire.
      if (!onScreen()) return;
      leave();
      resumePending(why);
    },
  });
  const submit = form.handleSubmit((values) => signIn.mutate(values));
  return (
    <AuthFrame title={t.auth.signInTitle} why={why && t.auth.why[why]}>
      <EmailField control={form.control} name="email" />
      <PasswordField control={form.control} name="password" onSubmit={() => void submit()} />
      <Button wide title={t.auth.signIn} loading={signIn.isPending} onPress={() => void submit()} />
      <View style={styles.links}>
        <Button
          compact
          kind="quiet"
          flush="start"
          title={t.auth.forgot}
          onPress={() => router.navigate({ pathname: '/auth/forgot', params: why ? { why } : {} })}
        />
        <Button
          compact
          kind="quiet"
          flush="end"
          title={t.auth.signUp}
          onPress={() => router.replace({ pathname: '/auth/sign-up', params: why ? { why } : {} })}
        />
      </View>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm },
});
