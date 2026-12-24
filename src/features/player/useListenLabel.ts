import { resumeMsOf, useStoryProgress } from '@/features/library/progress';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { usePlayer } from './store';

/** Ce que fera le bouton « Écouter » de cette histoire, dit exactement : reprendre, réécouter, mettre en pause. */
export function useListenLabel(story: Story): string {
  const { t, clock } = useI18n();
  const progress = useStoryProgress(story.id);
  const status = usePlayer((s) => (s.story?.id === story.id ? s.status : 'idle'));
  if (status === 'playing' || status === 'loading') return t.story.pause;
  if (status === 'paused') return t.story.resume;
  if (status === 'ended') return t.story.playAgain;
  const resumeMs = resumeMsOf(progress);
  if (resumeMs) return t.story.resumeAt(clock(resumeMs));
  return progress?.completedAt ? t.story.playAgain : t.story.play;
}
