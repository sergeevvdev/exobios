import { restore, type Game } from "./survival";

const slot = "expedition";
function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("exobios", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("progress");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("blocked"));
  });
}

// A revision belongs to the local slot, never to an imported file.
// Compare and write in the same transaction so a stale tab cannot roll back a pickup.
export async function load() {
  const db = await openDatabase();
  const saved = await new Promise<unknown>((resolve, reject) => {
    const request = db
      .transaction("progress")
      .objectStore("progress")
      .get(slot);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let revision = 0;
  let game: Game | null = null;
  if (saved !== undefined) {
    if (
      !saved ||
      typeof saved !== "object" ||
      !("game" in saved) ||
      !("revision" in saved) ||
      typeof saved.revision !== "number" ||
      !Number.isSafeInteger(saved.revision) ||
      saved.revision < 1
    )
      throw Error("invalid slot");
    game = restore(saved.game);
    if (!game) throw Error("unsupported save");
    revision = saved.revision;
  }
  function save(state: Game) {
    const snapshot = structuredClone(state);
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction("progress", "readwrite");
      const store = tx.objectStore("progress");
      const read = store.get(slot);
      read.onsuccess = () => {
        if ((read.result?.revision ?? 0) !== revision) {
          tx.abort();
          return;
        }
        store.put({ revision: revision + 1, game: snapshot }, slot);
      };
      tx.oncomplete = () => {
        revision++;
        resolve();
      };
      tx.onabort = () => reject(tx.error ?? Error("concurrent save"));
    });
  }
  return { game, save };
}
