import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { Button, toast } from '@/design-system/components';
import { AuthFrame } from '@/features/auth/components/AuthFrame';
import { PasswordField } from '@/features/auth/components/fields';
import { resumeHeld } from '@/features/auth/gate';
import { newPasswordSchema } from '@/features/auth/schemas';
import { useLeaveAuth } from '@/features/auth/useLeaveAuth';
import { useI18n } from '@/i18n';
import { useOnScreen } from '@/lib/useOnScreen';
import { backend } from '@/services';

export default function NewPassword() {
  const { t } = useI18n();
  const form = useForm({
    defaultValues: { password: '' },
    mode: 'onTouched',
    resolver: zodResolver(newPasswordSchema(t)),
  });
  const onScreen = useOnScreen();
  const leave = useLeaveAuth();
  const change = useMutation({
    mutationFn: backend.auth.setPassword,
    gcTime: 0,
    onSuccess: () => {
      toast(t.auth.passwordChanged, 'check');
      if (!onScreen()) return;
      leave();
      resumeHeld();
    },
  });
  const submit = form.handleSubmit(({ password }) => change.mutate(password));
  return (
    <AuthFrame title={t.auth.newPasswordTitle}>
      <PasswordField purpose="replace" control={form.control} name="password" onSubmit={() => void submit()} />
      <Button wide title={t.auth.newPasswordSave} loading={change.isPending} onPress={() => void submit()} />
    </AuthFrame>
  );
}
