import { useIsMutating, useMutation } from '@tanstack/react-query';

import { usePreferences } from '@/features/preferences/store';
import { useRefreshStories } from '@/features/stories/queries';
import type { StoryValues } from '@/features/stories/storySchema';
import type { Story } from '@/lib/domain';
import { backend } from '@/services';
import { isAppError, messageOf } from '@/services/errors';

import { type Draft, useDrafts } from './drafts';

export const publishKey = (draftId: string) => ['publish', draftId] as const;

/** Vrai tant que ce brouillon est en route, même si l'écran qui l'envoie s'est refermé : on ne peut alors ni l'effacer, ni le renvoyer. */
export const useSending = (draftId: string): boolean => useIsMutating({ mutationKey: publishKey(draftId) }) > 0;

/**
 * Publie un brouillon. Il n'est retiré de l'appareil qu'une fois l'histoire acceptée.
 * `done` part même si la personne a quitté l'écran pendant l'envoi : elle doit savoir que son histoire est partie.
 */
export function usePublish(draft: Draft, done: (story: Story) => void) {
  const refresh = useRefreshStories();
  const drop = useDrafts((s) => s.drop);
  return useMutation({
    mutationKey: publishKey(draft.id),
    mutationFn: ({ consent: _consent, ...values }: StoryValues) =>
      backend.stories.publish({ ...values, recording: draft.recording, durationMs: draft.durationMs }),
    meta: { refusal: (error, t) => (isAppError(error, 'network') ? t.publish.draftKept : messageOf(error, t)) },
    onSuccess: async (story) => {
      usePreferences.getState().set({ lastPublish: { lang: story.lang, region: story.region } });
      await drop(draft.id, true);
      done(story);
      void refresh();
    },
  });
}
