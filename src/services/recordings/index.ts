import { Directory, File, Paths } from 'expo-file-system';

import { AppError } from '../errors';

import { EXTENSION_TYPES, type RecordingVault } from './types';

const folder = () => {
  const dir = new Directory(Paths.document, 'recordings');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

const open = (reference: string) => {
  const file = new File(folder(), reference);
  if (!file.exists) throw new AppError('audio', reference);
  return file;
};

/** iOS et Android : dossier de documents de l'application, exclu de la purge du cache. */
export const recordings: RecordingVault = {
  async keep(temporaryUri, id) {
    const source = new File(temporaryUri);
    const reference = `${id}${source.extension || '.m4a'}`;
    try {
      await source.move(new File(folder(), reference), { overwrite: true });
    } catch (cause) {
      throw new AppError('storage', undefined, { cause });
    }
    return reference;
  },
  uri: async (reference) => open(reference).uri,
  async read(reference) {
    const extension = reference.split('.').pop()!.toLowerCase();
    return {
      body: await open(reference).arrayBuffer(),
      contentType: EXTENSION_TYPES[extension] ?? 'audio/mp4',
      extension,
    };
  },
  async remove(reference) {
    const file = new File(folder(), reference);
    if (file.exists) file.delete();
  },
  async clear() {
    const dir = new Directory(Paths.document, 'recordings');
    if (dir.exists) dir.delete();
  },
};
