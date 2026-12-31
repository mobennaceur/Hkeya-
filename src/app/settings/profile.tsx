import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button, ErrorState, Header, ListSkeleton, Screen, toast } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { NameField } from '@/features/auth/components/fields';
import { useMe, useRename } from '@/features/auth/me';
import { nameRule } from '@/features/auth/schemas';
import { LeaveGuard, useLeaveWhen } from '@/features/forms/LeaveGuard';
import { useI18n } from '@/i18n';
import type { Me } from '@/lib/domain';
import { AppError } from '@/services/errors';

export default function ProfileRoute() {
  const { t } = useI18n();
  const me = useMe();
  if (me.data) return <EditName me={me.data} />;
  return (
    <Screen header={<Header close title={t.settings.profile} />}>
      {me.isFetching ? (
        <ListSkeleton rows={1} />
      ) : (
        <ErrorState error={me.error ?? new AppError('authRequired')} onRetry={() => void me.refetch()} />
      )}
    </Screen>
  );
}

function EditName({ me }: { me: Me }) {
  const { t } = useI18n();
  const rename = useRename();
  const form = useForm({
    defaultValues: { name: me.name },
    mode: 'onTouched',
    resolver: zodResolver(z.object({ name: nameRule(t) })),
  });
  useLeaveWhen(rename.isSuccess, () => toast(t.auth.welcome(form.getValues('name')), 'check'));
  const submit = form.handleSubmit(({ name }) => rename.mutate(name));
  return (
    <Screen
      header={<Header close title={t.settings.profile} />}
      footer={<Button wide title={t.actions.save} loading={rename.isPending} onPress={() => void submit()} />}
    >
      <View style={styles.form}>
        <NameField control={form.control} name="name" onSubmit={() => void submit()} />
      </View>
      <LeaveGuard changed={form.formState.isDirty && !rename.isSuccess} />
    </Screen>
  );
}

const styles = StyleSheet.create({ form: { paddingTop: space.sm } });
