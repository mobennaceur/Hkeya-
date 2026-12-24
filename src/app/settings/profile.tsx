import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import {
  Button,
  ErrorState,
  Header,
  ListSkeleton,
  Screen,
  SelectField,
  TextField,
  toast,
} from '@/design-system/components';
import { Door } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { nameRule } from '@/features/auth/schemas';
import { LeaveGuard, useLeaveWhen } from '@/features/forms/LeaveGuard';
import { useMe, useUpdateMe } from '@/features/people/queries';
import { useI18n } from '@/i18n';
import { LIMITS, type Me, REGIONS, type RegionCode } from '@/lib/domain';
import { AppError } from '@/services/errors';

/** 48 portes possibles. Un pas de 11 change à la fois la couleur et les clous. */
const DOORS = 48;
const nextDoor = (seed: number) => ((seed % DOORS) + 11) % DOORS;

export default function EditProfileRoute() {
  const { t } = useI18n();
  const me = useMe();
  if (me.data) return <EditProfile me={me.data} />;
  return (
    <Screen header={<Header close title={t.profile.edit} />}>
      {me.isFetching ? (
        <ListSkeleton rows={3} />
      ) : (
        <ErrorState error={me.error ?? new AppError('authRequired')} onRetry={() => void me.refetch()} />
      )}
    </Screen>
  );
}

function EditProfile({ me }: { me: Me }) {
  const { t, region } = useI18n();
  const update = useUpdateMe();
  const form = useForm({
    defaultValues: { name: me.name, bio: me.bio, region: me.region as RegionCode | null, doorSeed: me.doorSeed },
    mode: 'onTouched',
    resolver: zodResolver(
      z.object({
        name: nameRule(t),
        bio: z.string().trim().max(LIMITS.bioMax, t.fields.tooLong(LIMITS.bioMax)),
        region: z.enum(REGIONS).nullable(),
        doorSeed: z.number().int().min(0),
      }),
    ),
  });
  useLeaveWhen(update.isSuccess, () => toast(t.profile.saved, 'check'));
  const submit = form.handleSubmit((values) => update.mutate(values));
  return (
    <Screen
      header={<Header close title={t.profile.edit} />}
      footer={<Button wide title={t.actions.save} loading={update.isPending} onPress={() => void submit()} />}
    >
      <View style={styles.form}>
        <Controller
          control={form.control}
          name="doorSeed"
          render={({ field }) => (
            <View style={styles.door}>
              <Door seed={field.value} size={148} />
              <Button
                compact
                kind="secondary"
                icon="redo"
                feedback="door"
                title={t.profile.newDoor}
                onPress={() => field.onChange(nextDoor(field.value))}
                style={styles.centered}
              />
            </View>
          )}
        />
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              ref={field.ref}
              label={t.profile.name}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              maxLength={LIMITS.nameMax}
            />
          )}
        />
        <Controller
          control={form.control}
          name="region"
          render={({ field }) => (
            <SelectField<RegionCode | null>
              label={t.profile.region}
              selected={field.value}
              onSelect={field.onChange}
              options={[
                { value: null, title: t.publish.regionNone },
                ...REGIONS.map((code) => ({ value: code, title: region(code) })),
              ]}
            />
          )}
        />
        <Controller
          control={form.control}
          name="bio"
          render={({ field, fieldState }) => (
            <TextField
              ref={field.ref}
              label={t.profile.bio}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              multiline
              maxLength={LIMITS.bioMax}
              counter={field.value ? t.fields.counter(field.value.length, LIMITS.bioMax) : undefined}
            />
          )}
        />
      </View>
      <LeaveGuard changed={form.formState.isDirty && !update.isSuccess} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.xxl, paddingTop: space.sm },
  door: { alignItems: 'center', gap: space.md },
  centered: { alignSelf: 'center' },
});
