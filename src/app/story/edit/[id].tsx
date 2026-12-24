import { useLocalSearchParams } from 'expo-router';

import { Button, ErrorState, Header, ListSkeleton, Screen, toast } from '@/design-system/components';
import { useSession } from '@/features/auth/session';
import { LeaveGuard, useLeaveWhen } from '@/features/forms/LeaveGuard';
import { StoryForm, useStoryForm } from '@/features/stories/components/StoryForm';
import { useStory, useUpdateStory } from '@/features/stories/queries';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';
import { AppError } from '@/services/errors';

export default function EditStoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const query = useStory(id);
  const userId = useSession((s) => s.session?.userId);
  if (query.data && query.data.teller.id === userId) return <EditStory story={query.data} />;
  return (
    <Screen header={<Header close title={t.story.editTitle} />}>
      {query.isPending ? <ListSkeleton rows={3} /> : <ErrorState error={query.error ?? new AppError('forbidden')} />}
    </Screen>
  );
}

function EditStory({ story }: { story: Story }) {
  const { t } = useI18n();
  const update = useUpdateStory(story.id);
  const { title, theme, lang, region, place, summary, visibility } = story;
  // Repasser de « moi uniquement » à « tout le monde » redemande l'accord des personnes citées.
  const form = useStoryForm({
    title,
    theme,
    lang,
    region,
    place,
    summary,
    visibility,
    consent: visibility === 'public',
  });
  useLeaveWhen(update.isSuccess, () => toast(t.story.updated, 'check'));
  const submit = form.handleSubmit(({ consent: _consent, ...patch }) => update.mutate(patch));
  return (
    <Screen
      header={<Header close title={t.story.editTitle} />}
      footer={<Button wide title={t.actions.save} loading={update.isPending} onPress={() => void submit()} />}
    >
      <StoryForm form={form} />
      <LeaveGuard changed={form.formState.isDirty && !update.isSuccess} />
    </Screen>
  );
}
