import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode } from 'react';
import { Controller, useForm, type UseFormReturn, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Banner, Chip, Options, SelectField, Text, TextField, Touchable } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { Tile } from '@/design-system/tile/Tile';
import { radius, space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import { LANGS, LIMITS, REGIONS, type RegionCode, type ThemeCode, THEMES } from '@/lib/domain';
import { isDemo } from '@/services';

import { type StoryInput, storySchema, type StoryValues } from '../storySchema';

export type StoryFormApi = UseFormReturn<StoryInput, unknown, StoryValues>;

export function useStoryForm(defaults: StoryInput): StoryFormApi {
  const { t } = useI18n();
  return useForm<StoryInput, unknown, StoryValues>({
    defaultValues: defaults,
    // On corrige au moment de quitter un champ, puis l'erreur s'efface dès qu'elle est réparée.
    mode: 'onTouched',
    resolver: zodResolver(storySchema(t)) as never,
  });
}

/** Champs partagés par la publication et la modification. */
export function StoryForm({ form, children }: { form: StoryFormApi; children?: ReactNode }) {
  const { t, region } = useI18n();
  const styles = useStyles();
  const { control } = form;
  const visibility = useWatch({ control, name: 'visibility' });
  const p = t.publish;

  return (
    <View style={styles.form}>
      {children}
      <Controller
        control={control}
        name="title"
        render={({ field, fieldState }) => (
          <TextField
            ref={field.ref}
            label={p.titleLabel}
            hint={p.titleHint}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.titleMax}
            counter={
              field.value.length > LIMITS.titleMax - 20
                ? t.fields.counter(field.value.length, LIMITS.titleMax)
                : undefined
            }
            returnKeyType="done"
          />
        )}
      />

      <Controller
        control={control}
        name="theme"
        render={({ field, fieldState }) => (
          <View style={styles.group}>
            <Text variant="label">{p.themeLabel}</Text>
            <ThemePicker value={field.value} onChange={field.onChange} label={p.themeLabel} />
            {fieldState.error ? (
              <Text variant="small" color="danger" accessibilityLiveRegion="polite">
                {fieldState.error.message}
              </Text>
            ) : null}
          </View>
        )}
      />

      <Controller
        control={control}
        name="lang"
        render={({ field }) => (
          <View style={styles.group}>
            <Text variant="label">{p.langLabel}</Text>
            <View style={styles.wrap} role="radiogroup" aria-label={p.langLabel}>
              {LANGS.map((code) => (
                <Chip
                  key={code}
                  role="radio"
                  title={t.langs[code]}
                  selected={field.value === code}
                  onPress={() => field.onChange(code)}
                />
              ))}
            </View>
          </View>
        )}
      />

      <Controller
        control={control}
        name="region"
        render={({ field }) => (
          <SelectField<RegionCode | null>
            label={p.regionLabel}
            selected={field.value}
            onSelect={field.onChange}
            options={[
              { value: null, title: p.regionNone },
              ...REGIONS.map((code) => ({ value: code, title: region(code) })),
            ]}
          />
        )}
      />

      <Controller
        control={control}
        name="place"
        render={({ field, fieldState }) => (
          <TextField
            ref={field.ref}
            label={p.placeLabel}
            hint={p.placeHint}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.placeMax}
          />
        )}
      />

      <Controller
        control={control}
        name="summary"
        render={({ field, fieldState }) => (
          <TextField
            ref={field.ref}
            label={p.summaryLabel}
            multiline
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.summaryMax}
            counter={field.value ? t.fields.counter(field.value.length, LIMITS.summaryMax) : undefined}
          />
        )}
      />

      <Controller
        control={control}
        name="visibility"
        render={({ field }) => (
          <View style={styles.group}>
            <Text variant="label">{p.whoLabel}</Text>
            <Options
              label={p.whoLabel}
              selected={field.value}
              onSelect={field.onChange}
              options={[
                { value: 'public', title: p.whoPublic, hint: p.whoPublicHint },
                { value: 'private', title: p.whoPrivate, hint: p.whoPrivateHint },
              ]}
            />
            {isDemo ? <Banner>{t.demo.publish}</Banner> : null}
          </View>
        )}
      />

      {visibility === 'public' ? (
        <Controller
          control={control}
          name="consent"
          render={({ field, fieldState }) => (
            <View>
              <Options
                multiple
                label={p.consent}
                options={[{ value: 'consent', title: p.consent }]}
                selected={field.value ? ['consent'] : []}
                onSelect={() => field.onChange(!field.value)}
              />
              {fieldState.error ? (
                <Text variant="small" color="danger" accessibilityLiveRegion="polite" style={styles.error}>
                  {fieldState.error.message}
                </Text>
              ) : null}
            </View>
          )}
        />
      ) : null}
    </View>
  );
}

function ThemePicker({
  value,
  onChange,
  label,
}: {
  value: ThemeCode | null;
  onChange: (theme: ThemeCode) => void;
  label: string;
}) {
  const styles = useStyles();
  const { theme } = useI18n();
  return (
    <View style={styles.wrap} role="radiogroup" aria-label={label}>
      {THEMES.map((code) => {
        const on = value === code;
        return (
          <Touchable
            key={code}
            accessibilityRole="radio"
            aria-checked={on}
            label={theme(code)}
            feedback="select"
            onPress={() => onChange(code)}
            style={[styles.theme, on && styles.themeOn]}
          >
            <Tile motif={code} seed={0} size={34} />
            <Text variant="smallStrong" color={on ? 'onPrimary' : 'text'}>
              {theme(code)}
            </Text>
          </Touchable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  form: { gap: space.xxl, paddingTop: space.sm },
  group: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  theme: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingStart: 6,
    paddingEnd: space.md,
    borderRadius: radius.field,
    borderWidth: 1.5,
    borderColor: c.control,
  },
  themeOn: { backgroundColor: c.primary, borderColor: c.primary },
  error: { paddingTop: space.sm },
}));
