// IndexedDB, wrapped just enough. Three stores:
//   notes  - one record per note (text only, small)
//   pages  - the page images (JPEG blobs + thumbnails), linked to a note by noteId ('draft' while you're still adding pages)
//   kv     - settings, including the user's Gemini key. Everything stays on this device.
const NAME = 'scribe';
const VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

export function open(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('no-idb'));
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
      if (!db.objectStoreNames.contains('pages')) db.createObjectStore('pages', { keyPath: 'id' }).createIndex('noteId', 'noteId');
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
  opening.catch(() => (opening = null));
  return opening;
}

const done = <T>(req: IDBRequest<T>) => new Promise<T>((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const txDone = (tx: IDBTransaction) => new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

type Store = 'notes' | 'pages' | 'kv';

export async function get<T>(store: Store, key: IDBValidKey): Promise<T | undefined> {
  const db = await open();
  return done(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}
export async function all<T>(store: Store): Promise<T[]> {
  const db = await open();
  return done(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}
export async function byIndex<T>(store: Store, index: string, value: IDBValidKey): Promise<T[]> {
  const db = await open();
  return done(db.transaction(store).objectStore(store).index(index).getAll(value)) as Promise<T[]>;
}
export async function put(store: Store, value: unknown, key?: IDBValidKey) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value, key);
  return txDone(tx);
}
export async function putMany(store: Store, values: unknown[]) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  const s = tx.objectStore(store);
  for (const v of values) s.put(v);
  return txDone(tx);
}
export async function del(store: Store, keys: IDBValidKey | IDBValidKey[]) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  for (const k of Array.isArray(keys) ? keys : [keys]) tx.objectStore(store).delete(k);
  return txDone(tx);
}
export async function clear(stores: Store[]) {
  const db = await open();
  const tx = db.transaction(stores, 'readwrite');
  for (const s of stores) tx.objectStore(s).clear();
  return txDone(tx);
}

/** Ask the browser not to clear our data when space runs low. Returns whether storage is persistent. */
export async function persist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return false; }
}
export async function estimate(): Promise<{ used: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e ? { used: e.usage ?? 0, quota: e.quota ?? 0 } : null;
  } catch { return null; }
}
