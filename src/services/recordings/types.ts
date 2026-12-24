/**
 * Garde les prises de voix sur l'appareil, au-delà de la fermeture de l'application.
 * Une référence est un simple nom de fichier : sur iOS, le chemin complet change à chaque mise à jour.
 */
export interface RecordingVault {
  /** Met une prise à l'abri et renvoie sa référence. */
  keep(temporaryUri: string, id: string): Promise<string>;
  /** Adresse lisible par le lecteur audio. */
  uri(reference: string): Promise<string>;
  /** Contenu prêt à envoyer au serveur. */
  read(reference: string): Promise<{ body: ArrayBuffer; contentType: string; extension: string }>;
  remove(reference: string): Promise<void>;
  clear(): Promise<void>;
}

export const EXTENSION_TYPES: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  '3gp': 'audio/3gpp',
};
