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
import { useOnScreen } from '@/lib/useOnScreen';
import { backend } from '@/services';

export default function Forgot() {
  const { t } = useI18n();
  const { why } = useLocalSearchParams<{ why?: Reason }>();
  // Aucun e-mail ne part en démonstration : l'écran le dit d'entrée, et mène droit au nouveau mot de passe.
  const demo = backend.kind === 'demo';
  const onScreen = useOnScreen();
  const form = useForm({ defaultValues: { email: '' }, mode: 'onTouched', resolver: zodResolver(emailSchema(t)) });
  const reset = useMutation({
    mutationFn: backend.auth.requestPasswordReset,
    gcTime: 0,
    onSuccess: (sent) => {
      holdPending(why);
      if (sent === 'demo' && onScreen()) router.replace('/auth/new-password');
    },
  });
  const submit = form.handleSubmit(({ email }) => reset.mutate(email));
  return (
    <AuthFrame title={t.auth.resetTitle} text={demo ? undefined : t.auth.resetText} demoNote={t.auth.resetDemo}>
      <EmailField control={form.control} name="email" onSubmit={() => void submit()} />
      {reset.data === 'email' ? <Banner icon="mail">{t.auth.resetSent(reset.variables)}</Banner> : null}
      <Button
        wide
        title={demo ? t.auth.newPassword : t.auth.resetSend}
        loading={reset.isPending}
        onPress={() => void submit()}
      />
    </AuthFrame>
  );
}
