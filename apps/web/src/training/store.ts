import { parseTraining, type SavedTraining } from './Trainer';

/** Learned gestures live in IndexedDB, in this browser only. */
const DB = 'palmorrery';
const STORE = 'training';
const KEY = 'current';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) =>
    new Promise<T>((resolve, reject) => {
      const req = op(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).finally(() => db.close()),
  );
}

export async function loadTraining(): Promise<SavedTraining | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const value = await run('readonly', (s) => s.get(KEY));
    return value ? parseTraining(value) : null;
  } catch (err) {
    console.warn('Could not load learned gestures', err);
    return null;
  }
}

export const saveTraining = (t: SavedTraining): Promise<unknown> =>
  run('readwrite', (s) => s.put(t, KEY));

export const clearTraining = (): Promise<unknown> => run('readwrite', (s) => s.delete(KEY));
