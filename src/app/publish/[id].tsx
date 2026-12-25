import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, Confirm, ErrorState, goBack, Header, Screen, Text, toast } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { withAccount } from '@/features/auth/gate';
import { useIsMember } from '@/features/auth/session';
import { TakePreview } from '@/features/record/components/TakePreview';
import { type Draft, type DraftForm, useDraft, useDrafts } from '@/features/record/drafts';
import { publishKey, usePublish, useSending } from '@/features/record/usePublish';
import { StoryForm, useStoryForm } from '@/features/stories/components/StoryForm';
import type { StoryInput } from '@/features/stories/storySchema';
import { useAgo, useI18n } from '@/i18n';
import { useOnScreen } from '@/lib/useOnScreen';
import { AppError } from '@/services/errors';
import { queryClient } from '@/services/query';

const SAVE_DELAY = 600;

export default function PublishRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useDraft(id);
  // Le brouillon disparaît à la publication : on garde celui de l'ouverture pour finir l'écran proprement.
  const [opened] = useState(draft);
  const current = draft ?? opened;
  if (!current) {
    return (
      <Screen header={<Header close />}>
        <ErrorState error={new AppError('audio')} />
      </Screen>
    );
  }
  return <Publish draft={current} />;
}

function Publish({ draft }: { draft: Draft }) {
  const { t } = useI18n();
  const member = useIsMember();
  const patch = useDrafts((s) => s.patch);
  const drop = useDrafts((s) => s.drop);
  const onScreen = useOnScreen();
  const publish = usePublish(draft, (story) => {
    toast(story.visibility === 'public' ? t.publish.published : t.publish.kept, 'check');
    if (onScreen()) router.replace({ pathname: '/story/[id]', params: { id: story.id } });
  });
  const sending = useSending(draft.id);
  const form = useStoryForm({ ...draft.form, consent: false });
  // Le brouillon tel qu'il était à l'ouverture : la saisie en cours le modifie sans cesse.
  const [{ touched: restored, updatedAt }] = useState(draft);
  const lastTouched = useAgo(updatedAt);
  const [confirming, setConfirming] = useState<'redo' | 'drop' | null>(null);
  const [isPrivate, setPrivate] = useState(draft.form.visibility === 'private');

  // Enregistrement continu du brouillon : quitter l'écran, recevoir un appel ou perdre la batterie ne coûte rien.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: DraftForm | null = null;
    const flush = () => {
      clearTimeout(timer);
      if (pending) patch(draft.id, pending);
      pending = null;
    };
    const stop = form.subscribe({
      formState: { values: true, dirtyFields: true },
      callback: ({ values }) => {
        const { consent: _consent, ...fields } = values as StoryInput;
        setPrivate(fields.visibility === 'private');
        pending = fields;
        clearTimeout(timer);
        timer = setTimeout(flush, SAVE_DELAY);
      },
    });
    return () => {
      flush();
      stop();
    };
  }, [draft.id, form, patch]);

  // Partir sans publier ne perd rien, partir pendant l'envoi ne l'arrête pas : on le dit, sinon la personne croit avoir tout effacé.
  const words = useRef(t.publish);
  useEffect(() => {
    words.current = t.publish;
  }, [t]);
  useEffect(
    () => () => {
      if (!useDrafts.getState().drafts.some((d) => d.id === draft.id)) return;
      if (queryClient.isMutating({ mutationKey: publishKey(draft.id) })) toast(words.current.sending, 'clock');
      else toast(words.current.draftSaved, 'check');
    },
    [draft.id],
  );

  const submit = form.handleSubmit((values) => withAccount('publish', () => publish.mutate(values)));

  return (
    <Screen
      header={<Header close title={t.publish.title} />}
      footer={
        <View style={styles.footer}>
          {member ? null : (
            <Text variant="small" color="textSoft" align="center">
              {t.publish.needAccount}
            </Text>
          )}
          <Button
            wide
            title={isPrivate ? t.publish.submitPrivate : t.publish.submitPublic}
            loading={sending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <StoryForm form={form}>
        {restored ? (
          <Banner
            icon="redo"
            action={
              <Button
                compact
                kind="quiet"
                title={t.actions.remove}
                disabled={sending}
                onPress={() => setConfirming('drop')}
              />
            }
          >
            {t.publish.restored(lastTouched)}
          </Banner>
        ) : null}
        <View style={styles.take}>
          {draft.question ? (
            <Text variant="item" color="textSoft" content>
              {draft.question}
            </Text>
          ) : null}
          <TakePreview recording={draft.recording} durationMs={draft.durationMs} />
          <Button
            compact
            kind="quiet"
            flush="start"
            icon="mic"
            title={t.publish.redo}
            disabled={sending}
            onPress={() => setConfirming('redo')}
          />
        </View>
      </StoryForm>
      <Confirm
        visible={confirming !== null}
        title={confirming === 'redo' ? t.record.discardTitle : t.record.draftDeleteTitle}
        text={confirming === 'redo' ? t.record.discardText : t.record.draftDeleteText}
        action={confirming === 'redo' ? t.record.discard : t.record.draftDelete}
        cancel={t.record.keepGoing}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          const redo = confirming === 'redo';
          setConfirming(null);
          // L'envoi a pu partir pendant que la question était à l'écran.
          if (sending) return;
          void drop(draft.id);
          if (redo) router.replace({ pathname: '/record', params: draft.asked === null ? {} : { q: draft.asked } });
          else {
            toast(t.record.draftDeleted, 'trash');
            goBack();
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ footer: { gap: space.sm }, take: { gap: space.sm } });
