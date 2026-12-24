import { AppError } from '../errors';

import { EXTENSION_TYPES, type RecordingVault } from './types';

const DB = 'hkeya-recordings';
const STORE = 'audio';

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new AppError('storage', undefined, { cause: request.error }));
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(new AppError('storage', undefined, { cause: tx.error }));
    });
  } finally {
    db.close();
  }
}

const urls = new Map<string, string>();

async function load(reference: string): Promise<Blob> {
  const blob = (await run('readonly', (s) => s.get(reference))) as Blob | undefined;
  if (!blob) throw new AppError('audio', reference);
  return blob;
}

/** Une application installée prie le téléphone de ne pas effacer ses prises quand la place manque. Un simple onglet ne demande rien. */
const askToKeep = () => {
  if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => undefined);
};

/** Navigateur : IndexedDB, la seule mémoire locale faite pour des fichiers. */
export const recordings: RecordingVault = {
  async keep(temporaryUri, id) {
    const blob = await (await fetch(temporaryUri)).blob();
    const extension = Object.entries(EXTENSION_TYPES).find(([, type]) => blob.type.startsWith(type))?.[0] ?? 'webm';
    const reference = `${id}.${extension}`;
    await run('readwrite', (s) => s.put(blob, reference));
    askToKeep();
    return reference;
  },
  async uri(reference) {
    let url = urls.get(reference);
    if (!url) {
      url = URL.createObjectURL(await load(reference));
      urls.set(reference, url);
    }
    return url;
  },
  async read(reference) {
    const blob = await load(reference);
    return {
      body: await blob.arrayBuffer(),
      contentType: blob.type.split(';')[0] || 'audio/webm',
      extension: reference.split('.').pop()!,
    };
  },
  async remove(reference) {
    const url = urls.get(reference);
    if (url) URL.revokeObjectURL(url);
    urls.delete(reference);
    await run('readwrite', (s) => s.delete(reference));
  },
  async clear() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
    await run('readwrite', (s) => s.clear());
  },
};
