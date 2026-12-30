import * as Crypto from "expo-crypto";
import { strFromU8, strToU8 } from "fflate";
import { api } from "@/api/client";
import type { User } from "@/api/types";
import { fileDate } from "@/utils/files";
import { buildXlsx, XLSX_MIME, type Cell } from "@/utils/xlsx";
import { repeatId } from "./repeats";
import { planImport } from "./importing";
import { getSnapshot, saveEntities, setMeta, wipeLocal } from "./store";
import { requestSync } from "./sync";
import { COLLECTIONS, type Collection, type EntityMap } from "./types";

// Profile -> Data: backup and Excel are made from the device's data and work offline; restoring and deleting change the
// server's copy, so they need the internet.

export const BACKUP_SCHEMA_VERSION = 1;

type Translate = (key: string, params?: Record<string, string | number>) => string;

// The file only; the screen decides where it goes (saved on the device or shared).
export type OutputFile = { name: string; bytes: Uint8Array; mimeType: string };

export const exportToExcel = (t: Translate): OutputFile => {
  const groups = new Map(getSnapshot("groups").map((group) => [group.id, group.name]));
  const people = [...getSnapshot("people")].sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));
  const events = [...getSnapshot("events")].sort((a, b) => a.date.localeCompare(b.date));
  const peopleRows: Cell[][] = [
    [t("person.name"), t("birthday.day"), t("birthday.month"), t("birthday.year"), t("person.group"), t("common.note")],
    ...people.map((person) => [person.name, person.day, person.month, person.year, groups.get(person.groupId ?? "") ?? "", person.note]),
  ];
  const eventRows: Cell[][] = [
    [t("event.title"), t("event.date"), t("event.time"), t("repeat.label"), t("common.note")],
    ...events.map((event) => [event.title, event.date, event.time, event.repeat ? t(`repeat.${repeatId(event.repeat)}`) : null, event.note]),
  ];
  const bytes = buildXlsx([
    { name: t("nav.birthdays"), rows: peopleRows, widths: [28, 8, 8, 8, 18, 50] },
    { name: t("data.events"), rows: eventRows, widths: [28, 12, 8, 20, 50] },
  ]);
  return { name: `NotificationList-${fileDate()}.xlsx`, bytes, mimeType: XLSX_MIME };
};

type BackupFile = {
  app: "NotificationList";
  schemaVersion: number;
  createdAt: string;
  settings: User["settings"];
  collections: { [C in Collection]: EntityMap[C][] };
};

export const createBackup = (user: User): OutputFile => {
  const data: BackupFile = {
    app: "NotificationList",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    settings: user.settings,
    collections: Object.fromEntries(COLLECTIONS.map((name) => [name, getSnapshot(name)])) as BackupFile["collections"],
  };
  return { name: `NotificationList-backup-${fileDate()}.json`, bytes: strToU8(JSON.stringify(data, null, 1)), mimeType: "application/json" };
};

export class BackupFileError extends Error {}

// Reads and checks a backup before anything is sent: the server checks every record again.
export const readBackup = (bytes: Uint8Array): BackupFile => {
  let data: BackupFile;
  try {
    data = JSON.parse(strFromU8(bytes).replace(/^\uFEFF/, ""));
  } catch {
    throw new BackupFileError("backup.noData");
  }
  if (data?.app !== "NotificationList" || !data.collections || typeof data.collections !== "object") throw new BackupFileError("backup.noData");
  if (data.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new BackupFileError("backup.version");
  return data;
};

// A sleeping free server needs up to a minute to wake: giving up early would report "no connection" while it goes on
// and finishes the restore.
const RESTORE_TIMEOUT_MS = 180_000;

// The server replaces the account's records in one go, then this device starts over from it.
export const restoreBackup = async ({ schemaVersion, collections, settings }: BackupFile) => {
  const { user } = await api.post<{ user: User }>("/data/restore", { schemaVersion, collections, settings }, { timeoutMs: RESTORE_TIMEOUT_MS });
  await startOver(user);
  return user;
};

// What of a backup isn't here yet, and adding it. Works offline: the records sync like any others. Groups go before the
// people in them. Stopped halfway, the same file can be imported again: it adds the rest.
export const readImport = ({ collections }: BackupFile) =>
  planImport(collections, { groups: getSnapshot("groups"), people: getSnapshot("people"), events: getSnapshot("events") }, () => Crypto.randomUUID());

export const runImport = async ({ groups, people, events }: ReturnType<typeof readImport>) => {
  await saveEntities("groups", groups);
  await saveEntities("people", people);
  await saveEntities("events", events);
};

// People, groups and events go; the account and settings stay.
export const deleteAllData = async () => {
  const { user } = await api.del<{ user: User }>("/data/all");
  await startOver(user);
  return user;
};

// The local copy is dropped and downloaded again under the server's new data epoch.
const startOver = async (user: User) => {
  await wipeLocal({ keepMeta: true });
  await setMeta({ epoch: String(user.dataEpoch), cursor: "0" });
  await requestSync();
};
