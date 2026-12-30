import type { LocalDb, OutboxRow, RowChange, StoredRow } from "./local.types";

// The browser's database. expo-sqlite isn't used here: in a browser it holds its files exclusively (a second tab
// can't open them) and needs cross-origin isolation headers. IndexedDB does neither, and its transactions keep
// several tabs from getting in each other's way.
const DB_NAME = "notificationlist";
const VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

const open = () => {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("entities", { keyPath: ["collection", "id"] });
      db.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true }).createIndex("record", ["collection", "id"]);
      db.createObjectStore("meta");
    };
    request.onsuccess = () => {
      const db = request.result;
      // A newer version of the site is upgrading in another tab, or the browser closed the database: open it again
      // when it's needed next.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      db.onclose = () => {
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
};

type Store = "entities" | "outbox" | "meta";

const result = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

// Runs `work` in one transaction; done once everything is on disk. `work` may wait only for this transaction's own
// requests: it ends by itself as soon as there are none.
const transaction = async <T,>(stores: Store[], mode: IDBTransactionMode, work: (store: (name: Store) => IDBObjectStore) => Promise<T>): Promise<T> => {
  const start = async () => (await open()).transaction(stores, mode);
  // The connection may have been closed in the meantime (iOS does that to a page in the background).
  const tx = await start().catch(() => {
    opening = null;
    return start();
  });
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });
  done.catch(() => {});
  let value: T;
  try {
    value = await work((name) => tx.objectStore(name));
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Already over.
    }
    throw error;
  }
  await done;
  return value;
};

// Tells the site's other tabs; a tab doesn't hear itself.
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("notificationlist.data");
const tellOthers = () => channel?.postMessage("changed");

const recordKey = (outbox: IDBObjectStore, collection: string, id: string) => result(outbox.index("record").getAll([collection, id])) as Promise<OutboxRow[]>;

export const local: LocalDb = {
  readEntities: () => transaction(["entities"], "readonly", (store) => result(store("entities").getAll()) as Promise<StoredRow[]>),

  writeOwn: async (changes) => {
    await transaction(["entities", "outbox"], "readwrite", async (store) => {
      const entities = store("entities");
      const outbox = store("outbox");
      for (const { collection, id, data } of changes) {
        // An earlier unsent edit of the same record gives way to this one.
        for (const row of await recordKey(outbox, collection, id)) if (data === null || row.op === "upsert") outbox.delete(row.seq);
        if (data === null) {
          entities.delete([collection, id]);
          outbox.add({ collection, id, op: "delete", data: null });
        } else {
          entities.put({ collection, id, data });
          outbox.add({ collection, id, op: "upsert", data });
        }
      }
    });
    tellOthers();
  },

  writeFromServer: async (changes, force = false) => {
    const applied = await transaction(["entities", "outbox"], "readwrite", async (store) => {
      const rows = force ? [] : ((await result(store("outbox").getAll())) as OutboxRow[]);
      const pending = new Set(rows.map((row) => `${row.collection}/${row.id}`));
      const entities = store("entities");
      const written: RowChange[] = [];
      for (const change of changes) {
        const { collection, id, data } = change;
        if (pending.has(`${collection}/${id}`)) continue;
        if (data === null) entities.delete([collection, id]);
        else entities.put({ collection, id, data });
        written.push(change);
      }
      return written;
    });
    if (applied.length) tellOthers();
    return applied;
  },

  readOutbox: (limit) => transaction(["outbox"], "readonly", (store) => result(store("outbox").getAll(null, limit)) as Promise<OutboxRow[]>),

  countOutbox: () => transaction(["outbox"], "readonly", (store) => result(store("outbox").count())),

  dropOutbox: async (seqs) => {
    if (!seqs.length) return;
    await transaction(["outbox"], "readwrite", async (store) => {
      for (const seq of seqs) store("outbox").delete(seq);
    });
    tellOthers();
  },

  getMeta: (key) => transaction(["meta"], "readonly", async (store) => ((await result(store("meta").get(key))) as string | undefined) ?? null),

  setMeta: (values) =>
    transaction(["meta"], "readwrite", async (store) => {
      for (const [key, value] of Object.entries(values)) store("meta").put(value, key);
    }),

  wipe: async (keepMeta) => {
    await transaction(["entities", "outbox", "meta"], "readwrite", async (store) => {
      store("entities").clear();
      store("outbox").clear();
      if (!keepMeta) store("meta").clear();
    });
    tellOthers();
  },

  onOutsideChange: (listener) => {
    channel?.addEventListener("message", listener);
    return () => channel?.removeEventListener("message", listener);
  },
};
