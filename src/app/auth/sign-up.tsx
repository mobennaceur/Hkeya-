import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';

import { Button, toast } from '@/design-system/components';
import { AuthFrame } from '@/features/auth/components/AuthFrame';
import { EmailField, NameField, PasswordField } from '@/features/auth/components/fields';
import { signUpSchema } from '@/features/auth/schemas';
import { useLeaveAuth } from '@/features/auth/useLeaveAuth';
import { useI18n } from '@/i18n';
import { callName } from '@/lib/names';
import { useOnScreen } from '@/lib/useOnScreen';
import { backend } from '@/services';

export default function SignUp() {
  const { t } = useI18n();
  const form = useForm({
    defaultValues: { name: '', email: '', password: '' },
    mode: 'onTouched',
    resolver: zodResolver(signUpSchema(t)),
  });
  const onScreen = useOnScreen();
  const leave = useLeaveAuth();
  const signUp = useMutation({
    mutationFn: backend.auth.signUp,
    // Un mot de passe ne reste pas en mémoire une fois l'écran fermé.
    gcTime: 0,
    onSuccess: (result, { name }) => {
      if (result !== 'signedIn') return;
      toast(t.auth.welcome(callName(name)), 'check');
      if (onScreen()) leave();
    },
  });
  const submit = form.handleSubmit((values) => signUp.mutate(values));

  if (signUp.data === 'confirmEmail') {
    return (
      <AuthFrame title={t.auth.confirmTitle} text={t.auth.confirmText(signUp.variables.email)}>
        <Button wide title={t.auth.signIn} onPress={() => router.replace('/auth/sign-in')} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={t.auth.signUpTitle} text={t.auth.signUpText}>
      <NameField control={form.control} name="name" />
      <EmailField control={form.control} name="email" />
      <PasswordField purpose="create" control={form.control} name="password" onSubmit={() => void submit()} />
      <Button wide title={t.auth.signUp} loading={signUp.isPending} onPress={() => void submit()} />
      <Button
        compact
        kind="quiet"
        flush="start"
        title={t.onboarding.haveAccount}
        onPress={() => router.replace('/auth/sign-in')}
      />
    </AuthFrame>
  );
}
