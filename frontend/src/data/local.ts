import { getDb, serialWrite } from "./db";
import type { LocalDb, OutboxRow, RowChange, StoredRow } from "./local.types";

const put = "INSERT OR REPLACE INTO entities (collection, id, data) VALUES (?, ?, ?)";
const drop = "DELETE FROM entities WHERE collection = ? AND id = ?";

export const local: LocalDb = {
  readEntities: async () => (await getDb()).getAllAsync<StoredRow>("SELECT collection, id, data FROM entities"),

  writeOwn: (changes) =>
    serialWrite((db) =>
      db.withTransactionAsync(async () => {
        for (const { collection, id, data } of changes) {
          if (data === null) {
            await db.runAsync(drop, collection, id);
            await db.runAsync("DELETE FROM outbox WHERE collection = ? AND id = ?", collection, id);
            await db.runAsync("INSERT INTO outbox (collection, id, op) VALUES (?, ?, 'delete')", collection, id);
          } else {
            await db.runAsync(put, collection, id, data);
            await db.runAsync("DELETE FROM outbox WHERE collection = ? AND id = ? AND op = 'upsert'", collection, id);
            await db.runAsync("INSERT INTO outbox (collection, id, op, data) VALUES (?, ?, 'upsert', ?)", collection, id, data);
          }
        }
      })
    ),

  writeFromServer: (changes, force = false) =>
    serialWrite(async (db) => {
      const rows = force ? [] : await db.getAllAsync<{ collection: string; id: string }>("SELECT collection, id FROM outbox");
      const pending = new Set(rows.map((row) => `${row.collection}/${row.id}`));
      const applied: RowChange[] = [];
      await db.withTransactionAsync(async () => {
        for (const change of changes) {
          const { collection, id, data } = change;
          if (pending.has(`${collection}/${id}`)) continue;
          if (data === null) await db.runAsync(drop, collection, id);
          else await db.runAsync(put, collection, id, data);
          applied.push(change);
        }
      });
      return applied;
    }),

  readOutbox: async (limit) => (await getDb()).getAllAsync<OutboxRow>("SELECT seq, collection, id, op, data FROM outbox ORDER BY seq LIMIT ?", limit),

  countOutbox: async () => (await (await getDb()).getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM outbox"))?.n ?? 0,

  dropOutbox: (seqs) =>
    serialWrite(async (db) => {
      if (!seqs.length) return;
      await db.runAsync(`DELETE FROM outbox WHERE seq IN (${seqs.map(() => "?").join(",")})`, ...seqs);
    }),

  getMeta: async (key) => (await (await getDb()).getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = ?", key))?.value ?? null,

  setMeta: (values) =>
    serialWrite((db) =>
      db.withTransactionAsync(async () => {
        for (const [key, value] of Object.entries(values)) {
          await db.runAsync("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", key, value);
        }
      })
    ),

  wipe: (keepMeta) =>
    serialWrite((db) =>
      db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM entities");
        await db.runAsync("DELETE FROM outbox");
        if (!keepMeta) await db.runAsync("DELETE FROM meta");
      })
    ),

  onOutsideChange: () => () => {},
};
