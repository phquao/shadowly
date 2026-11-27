/**
 * Lưu file audio user tải lên trong IndexedDB của trình duyệt (localStorage quá nhỏ cho file audio).
 * Khi có backend, thay bằng upload lên storage (S3, Supabase Storage…).
 */
const DB_NAME = "shadowly";
const STORE = "audio";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export const audioStore = {
  save: (id: string, blob: Blob) => run("readwrite", (store) => store.put(blob, id)).then(() => undefined),
  get: (id: string) => run<Blob | undefined>("readonly", (store) => store.get(id)).then((blob) => blob ?? null),
  remove: (id: string) => run("readwrite", (store) => store.delete(id)).then(() => undefined),
};
