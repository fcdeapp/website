/**
 * Finished textbook PDFs, kept in this browser (IndexedDB) so opening the same book again shows
 * the laid-out pages at once instead of rebuilding them. A book is stored only after it was
 * paginated completely; the key ties it to the content release and to the layout code, so a new
 * release or a design change simply misses the cache. Storage failures never block a book.
 */
export type CachedBook = { key: string; html: string; filename: string; lessons: number; blocks: number; savedAt: number };

const DB = "com.fcde.daewanggorae.web.v1:textbook-pdf";
const STORE = "books";
// A domain book can be tens of MB; keep only the most recent few.
const KEEP = 4;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then((db) => new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(request ? request.result : undefined); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  }));
}

/** FNV-1a over the layout code and styles: any change to how books are made invalidates them. */
export function layoutFingerprint(...parts: string[]) {
  let hash = 2166136261;
  for (const part of parts) for (let i = 0; i < part.length; i++) hash = Math.imul(hash ^ part.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16).padStart(8, "0");
}
export const bookKey = (contentFingerprint: string, domainId: string, subjectId: string, layout: string) =>
  [contentFingerprint, domainId, subjectId || "*", layout].join("|");

export async function readBook(key: string): Promise<CachedBook | undefined> {
  try {
    const book = await run<CachedBook>("readonly", (store) => store.get(key));
    return book && book.key === key && typeof book.html === "string" && book.html.includes("data-textbook-sheets") ? book : undefined;
  } catch { return undefined; }
}

export async function saveBook(book: Omit<CachedBook, "savedAt">) {
  try {
    await run("readwrite", (store) => store.put({ ...book, savedAt: Date.now() }));
    // Drop the oldest books beyond the limit (and any left from older releases).
    const all = (await run<CachedBook[]>("readonly", (store) => store.getAll())) || [];
    const stale = all.sort((a, b) => b.savedAt - a.savedAt).slice(KEEP);
    if (stale.length) await run("readwrite", (store) => { stale.forEach((b) => store.delete(b.key)); });
  } catch { /* storage full or unavailable: the book still prints */ }
}
