// IndexedDB-backed offline queue for cart/order mutations.
//
// IMPORTANT: This store is SHARED with public/service-worker.js. Both sides must
// agree on the same database name, version, object-store name and record shape
// so the app and the SW see the same queued operations. Keep DB_NAME /
// STORE_NAME / the record shape in sync with the inline IDB helper in the SW.

export const DB_NAME = 'orderslice-offline';
export const DB_VERSION = 1;
export const STORE_NAME = 'queue';

// Max replay attempts before an entry is dropped (dead-lettered) so a poison
// message can't loop forever.
export const MAX_RETRIES = 5;

export type QueueAction =
  | { type: 'addItem'; payload: unknown }
  | { type: 'updateItem'; itemId: string; quantity: number }
  | { type: 'removeItem'; itemId: string }
  | { type: 'clearCart' }
  | { type: 'placeOrder'; payload: Record<string, unknown>; idempotencyKey: string };

export type QueueEntry = {
  id: string;
  action: QueueAction;
  createdAt: string;
  retries: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  if (typeof window === 'undefined') return undefined;
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return undefined;
  }
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    let result: T | undefined;
    const maybeReq = fn(store);
    if (maybeReq) {
      maybeReq.onsuccess = () => { result = maybeReq.result; };
    }
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

function makeId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function enqueue(action: QueueAction): Promise<void> {
  const entry: QueueEntry = {
    id: makeId(),
    action,
    createdAt: new Date().toISOString(),
    retries: 0,
  };
  await withStore('readwrite', (store) => store.add(entry));
}

export async function getAll(): Promise<QueueEntry[]> {
  const all = await withStore<QueueEntry[]>('readonly', (store) => store.getAll());
  return (all ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function remove(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id));
}

export async function update(entry: QueueEntry): Promise<void> {
  await withStore('readwrite', (store) => store.put(entry));
}

export async function clear(): Promise<void> {
  await withStore('readwrite', (store) => store.clear());
}

export async function queueSize(): Promise<number> {
  const n = await withStore<number>('readonly', (store) => store.count());
  return n ?? 0;
}
