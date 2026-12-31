import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import {
  Banner,
  Button,
  Chip,
  FieldError,
  goBack,
  Header,
  Screen,
  SelectField,
  Text,
  TextField,
  toast,
} from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { useIsMember } from '@/features/auth/session';
import { useDraft } from '@/features/forms/useDraft';
import { usePreferences } from '@/features/preferences/store';
import { useSendSuggestion } from '@/features/suggestions/queries';
import { type SuggestionForm, suggestionSchema } from '@/features/suggestions/schema';
import { useI18n } from '@/i18n';
import { KINDS, LIMITS, REGIONS } from '@/lib/domain';
import { newId } from '@/lib/id';
import { useOnScreen } from '@/lib/useOnScreen';
import { isDemo } from '@/services';

export default function SuggestScreen() {
  const styles = useStyles();
  const { t, region, kind } = useI18n();
  const member = useIsMember();
  const from = usePreferences((s) => s.from);
  const [id] = useState(newId);
  const send = useSendSuggestion();
  const onScreen = useOnScreen();
  const form = useForm<SuggestionForm>({
    // Le gouvernorat de départ est le plus probable : on connaît les coins de chez soi.
    defaultValues: { name: '', region: from, kind: 'nature', text: '' },
    mode: 'onTouched',
    resolver: zodResolver(suggestionSchema(t)),
  });
  const draft = useDraft('suggestion', form);
  const submit = form.handleSubmit((input) =>
    send.mutate(
      { id, input },
      {
        onSuccess: () => {
          draft.forget();
          toast(t.suggest.sent, 'check');
          if (onScreen()) goBack();
        },
      },
    ),
  );
  // Sur un serveur, une proposition attend une réponse : il faut savoir à qui répondre.
  const blocked = !isDemo && !member;

  return (
    <Screen
      header={<Header close title={t.suggest.title} />}
      footer={
        blocked ? (
          <Button wide title={t.auth.signIn} onPress={() => router.push('/auth/sign-in')} />
        ) : (
          <Button wide title={t.suggest.send} loading={send.isPending} onPress={() => void submit()} />
        )
      }
    >
      <View style={styles.form}>
        <Text color="textSoft">{t.suggest.text}</Text>
        {isDemo ? <Banner icon="alert">{t.demo.suggest}</Banner> : null}
        {blocked ? <Banner icon="alert">{t.auth.needed}</Banner> : null}
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              ref={field.ref}
              label={t.suggest.name}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              maxLength={LIMITS.titleMax}
            />
          )}
        />
        <Controller
          control={form.control}
          name="region"
          render={({ field }) => (
            <SelectField
              label={t.suggest.region}
              selected={field.value}
              onSelect={field.onChange}
              options={REGIONS.map((code) => ({ value: code, title: region(code) }))}
            />
          )}
        />
        <Controller
          control={form.control}
          name="kind"
          render={({ field, fieldState }) => (
            <View style={styles.group}>
              <Text variant="label">{t.suggest.kind}</Text>
              <View role="radiogroup" aria-label={t.suggest.kind} style={styles.kinds}>
                {KINDS.map((code) => (
                  <Chip
                    key={code}
                    role="radio"
                    icon={code}
                    title={kind(code)}
                    selected={field.value === code}
                    onPress={() => field.onChange(code)}
                  />
                ))}
              </View>
              {fieldState.error ? <FieldError>{fieldState.error.message ?? t.fields.choose}</FieldError> : null}
            </View>
          )}
        />
        <Controller
          control={form.control}
          name="text"
          render={({ field, fieldState }) => (
            <TextField
              ref={field.ref}
              label={t.suggest.why}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              multiline
              maxLength={LIMITS.suggestionMax}
              counter={field.value ? t.fields.counter(field.value.length, LIMITS.suggestionMax) : undefined}
            />
          )}
        />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  form: { gap: space.xl, paddingTop: space.xs },
  group: { gap: space.sm },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));
