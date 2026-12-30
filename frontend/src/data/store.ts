import { local } from "./local";
import type { RowChange } from "./local.types";
import { COLLECTIONS, type Collection, type EntityMap } from "./types";

// In-memory mirror of the records in the device's database. Screens read from it synchronously (useCollection), so
// lists never wait for the database.

type AnyEntity = EntityMap[Collection];
type Listener = () => void;

const records = new Map<Collection, Map<string, AnyEntity>>(COLLECTIONS.map((name) => [name, new Map()]));
// Arrays handed to React: replaced (not mutated) on change, so useSyncExternalStore sees a new value.
const snapshots = new Map<Collection, AnyEntity[]>(COLLECTIONS.map((name) => [name, []]));
const listeners = new Set<Listener>();
let changeListener: (() => void) | null = null;

const refresh = (changed: Iterable<Collection>) => {
  for (const name of new Set(changed)) {
    snapshots.set(name, [...records.get(name)!.values()]);
  }
  listeners.forEach((listener) => listener());
};

export const subscribe = (listener: Listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getSnapshot = <C extends Collection>(collection: C) => snapshots.get(collection) as EntityMap[C][];

export const getRecord = <C extends Collection>(collection: C, id: string) =>
  records.get(collection)!.get(id) as EntityMap[C] | undefined;

// The sync engine registers here to be told about local writes.
export const onLocalChange = (listener: (() => void) | null) => {
  changeListener = listener;
};

// Counts writes: records read while one was under way are already out of date.
let writes = 0;
let writing = 0;
const write = async <T,>(work: () => Promise<T>): Promise<T> => {
  writes += 1;
  writing += 1;
  try {
    return await work();
  } finally {
    writing -= 1;
  }
};

export const loadAll = async () => {
  let rows;
  let seen;
  do {
    seen = writes;
    rows = await local.readEntities();
  } while (seen !== writes || writing > 0);
  COLLECTIONS.forEach((name) => records.get(name)!.clear());
  for (const row of rows) {
    records.get(row.collection)?.set(row.id, { ...JSON.parse(row.data), id: row.id });
  }
  refresh(COLLECTIONS);
};

// The browser only: another tab changed the data.
export const onOutsideChange = local.onOutsideChange;

const toRow = (collection: Collection, { id, ...data }: AnyEntity): RowChange => ({ collection, id, data: JSON.stringify(data) });

// Local create/edit (spec 4.1): saved on the device at once, queued for the server. An earlier unsent edit of the
// same record is replaced, so only the latest version is sent.
// Screens see the change immediately (memory first); the write to disk follows, and sync is only nudged once the
// record and its outbox entry are there.
export const saveEntity = <C extends Collection>(collection: C, entity: EntityMap[C]) => saveEntities(collection, [entity]);

// Several records of one collection in one transaction and one re-render.
export const saveEntities = async <C extends Collection>(collection: C, entities: EntityMap[C][]) => {
  if (!entities.length) return;
  const map = records.get(collection)!;
  entities.forEach((entity) => map.set(entity.id, entity));
  refresh([collection]);
  await write(() => local.writeOwn(entities.map((entity) => toRow(collection, entity))));
  changeListener?.();
};

// For writes a screen doesn't wait for: the change is already visible, so a failed disk write is only logged.
export const reportWriteError = (error: unknown) => console.error("local write failed:", error);

export const removeEntity = (collection: Collection, id: string) => removeEntities(collection, [id]);

// Several deletions in one transaction and one re-render (e.g. an account's transactions). Memory first, as above.
export const removeEntities = async (collection: Collection, ids: string[]) => {
  if (!ids.length) return;
  const map = records.get(collection)!;
  ids.forEach((id) => map.delete(id));
  refresh([collection]);
  await write(() => local.writeOwn(ids.map((id) => ({ collection, id, data: null }))));
  changeListener?.();
};

export type RemoteChange = {
  collection: Collection;
  id: string;
  deleted: boolean;
  data?: Record<string, unknown>;
};

// Changes from /sync/pull. A record with an unsent local edit is skipped: the local version goes up on the next
// push and comes back from the server after that.
export const applyRemote = (changes: RemoteChange[]) =>
  fromServer(
    changes.filter((change) => records.has(change.collection)).map(({ collection, id, deleted, data }) => ({ collection, id, data: deleted ? null : JSON.stringify(data ?? {}) })),
    false
  );

// Replaces one record with the server's copy, or drops it when the server has none (after a rejected change).
export const replaceFromServer = (collection: Collection, id: string, data: Record<string, unknown> | null) =>
  fromServer([{ collection, id, data: data && JSON.stringify(data) }], true);

const fromServer = async (changes: RowChange[], force: boolean) => {
  if (!changes.length) return;
  const applied = await write(() => local.writeFromServer(changes, force));
  for (const { collection, id, data } of applied) {
    const map = records.get(collection)!;
    if (data === null) map.delete(id);
    else map.set(id, { ...JSON.parse(data), id } as AnyEntity);
  }
  refresh(applied.map((change) => change.collection));
};

// --- outbox and meta ----------------------------------------------------------------------------------------------

export const { readOutbox, countOutbox, dropOutbox, getMeta, setMeta } = local;

// Clears the records and the queue. `keepMeta` keeps whose data it was (used after "delete all data" elsewhere).
export const wipeLocal = async ({ keepMeta = false } = {}) => {
  await write(() => local.wipe(keepMeta));
  COLLECTIONS.forEach((name) => records.get(name)!.clear());
  refresh(COLLECTIONS);
};
