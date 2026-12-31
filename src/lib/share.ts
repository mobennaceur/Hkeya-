import { Share } from 'react-native';

/** Partage par la feuille du téléphone. `copied` : rien de tel ici, le texte est allé dans le presse-papiers. */
export async function shareText(message: string, url?: string): Promise<'shared' | 'copied' | 'dismissed' | 'failed'> {
  try {
    const { action } = await Share.share({ message: url ? `${message}\n${url}` : message });
    return action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return 'failed';
  }
}
