import type { Collection } from "./types";

// What the store needs from the device's database: SQLite in the app (local.ts), IndexedDB in the browser
// (local.web.ts). Records travel as JSON without the id.
export type StoredRow = { collection: Collection; id: string; data: string };
// data: null = deleted.
export type RowChange = { collection: Collection; id: string; data: string | null };
export type OutboxRow = { seq: number; collection: Collection; id: string; op: "upsert" | "delete"; data: string | null };

export type LocalDb = {
  readEntities: () => Promise<StoredRow[]>;
  // The user's own changes: stored and queued for the server in one transaction.
  writeOwn: (changes: RowChange[]) => Promise<void>;
  // The server's changes. A record with an unsent local change is left alone unless `force`. Returns what was applied.
  writeFromServer: (changes: RowChange[], force?: boolean) => Promise<RowChange[]>;
  readOutbox: (limit: number) => Promise<OutboxRow[]>;
  countOutbox: () => Promise<number>;
  dropOutbox: (seqs: number[]) => Promise<void>;
  getMeta: (key: string) => Promise<string | null>;
  setMeta: (values: Record<string, string>) => Promise<void>;
  wipe: (keepMeta: boolean) => Promise<void>;
  // Another tab of the site changed the data. Never happens in the app.
  onOutsideChange: (listener: () => void) => () => void;
};
