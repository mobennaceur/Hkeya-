/** Partage du navigateur quand il existe, sinon le presse-papiers. */
export async function shareText(message: string, url?: string): Promise<'shared' | 'copied' | 'dismissed' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share(url ? { text: message, url } : { text: message });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'dismissed';
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${message}\n${url}` : message);
    return 'copied';
  } catch {
    return 'failed';
  }
}
