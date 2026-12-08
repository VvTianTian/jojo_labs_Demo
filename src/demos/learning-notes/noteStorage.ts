import { STORAGE_KEY, type NoteDraft } from "./notes";

// Save the draft and its audio files together, including when a file is deleted.
function accessDraft<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(STORAGE_KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("drafts");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      try {
        const transaction = database.transaction("drafts", mode);
        const request = operation(transaction.objectStore("drafts"));
        transaction.oncomplete = () => { database.close(); resolve(request.result); };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      } catch (error) {
        database.close();
        reject(error);
      }
    };
  });
}

export const readNoteDraft = (key: string): Promise<unknown> => accessDraft("readonly", (store) => store.get(key));

export async function saveNoteDraft(key: string, draft: NoteDraft) {
  await accessDraft("readwrite", (store) => store.put(draft, key));
}
