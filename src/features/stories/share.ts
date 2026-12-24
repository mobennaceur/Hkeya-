import { Platform, Share } from 'react-native';

import { toast } from '@/design-system/components/toast';
import type { I18n } from '@/i18n';
import type { Story } from '@/lib/domain';

/** Adresse publique d'une histoire. Vide tant qu'aucun site HKEYA n'existe : on partage alors le texte seul, sans lien mort. */
const BASE = process.env.EXPO_PUBLIC_SHARE_BASE_URL?.replace(/\/+$/, '');

export async function shareStory(story: Story, { t }: I18n) {
  const text = t.story.shareText(story.title, story.teller.name);
  const message = BASE ? `${text} ${BASE}/story/${story.id}` : text;
  try {
    await Share.share({ message }, { dialogTitle: story.title });
  } catch (error) {
    if ((error as { name?: string }).name === 'AbortError') return;
    // Navigateur sans partage natif : le texte part dans le presse-papiers, sinon on le dit.
    const copied =
      Platform.OS === 'web' &&
      (await navigator.clipboard?.writeText(message).then(
        () => true,
        () => false,
      ));
    toast(copied ? t.story.copied : t.story.shareFailed, copied ? 'check' : 'alert');
  }
}
