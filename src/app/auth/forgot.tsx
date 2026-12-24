import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';

import { Banner, Button } from '@/design-system/components';
import { AuthFrame } from '@/features/auth/components/AuthFrame';
import { EmailField } from '@/features/auth/components/fields';
import { holdPending, type Reason } from '@/features/auth/gate';
import { emailSchema } from '@/features/auth/schemas';
import { useI18n } from '@/i18n';
import { backend } from '@/services';

export default function Forgot() {
  const { t } = useI18n();
  const { why } = useLocalSearchParams<{ why?: Reason }>();
  const form = useForm({ defaultValues: { email: '' }, mode: 'onTouched', resolver: zodResolver(emailSchema(t)) });
  const reset = useMutation({
    mutationFn: backend.auth.requestPasswordReset,
    gcTime: 0,
    onSuccess: () => holdPending(why),
  });
  const submit = form.handleSubmit(({ email }) => reset.mutate(email));
  return (
    <AuthFrame title={t.auth.resetTitle} text={t.auth.resetText}>
      <EmailField control={form.control} name="email" onSubmit={() => void submit()} />
      {reset.data === 'email' ? <Banner icon="mail">{t.auth.resetSent(reset.variables)}</Banner> : null}
      {reset.data === 'demo' ? (
        <>
          <Banner icon="alert">{t.auth.resetDemo}</Banner>
          <Button wide title={t.auth.newPassword} onPress={() => router.replace('/auth/new-password')} />
        </>
      ) : (
        <Button wide title={t.auth.resetSend} loading={reset.isPending} onPress={() => void submit()} />
      )}
    </AuthFrame>
  );
}
