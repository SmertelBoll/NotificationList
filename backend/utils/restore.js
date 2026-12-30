import crypto from "crypto";
import UserModel from "../models/user.js";
import { entitySchemas } from "../validations/entities.js";
import { settingsSchema } from "../validations/me.js";
import { AppError } from "./AppError.js";
import { SYNCED_MODELS, reserveSeq } from "./syncEngine.js";
import { withUserLock } from "./userLock.js";

// "Restore a backup": the client sends the backup file's content. Every record of the account is replaced, all or
// nothing.
export const BACKUP_SCHEMA_VERSION = 1;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const invalid = (path, message) => new AppError(400, "backup.invalid", [{ path, message }]);

// Checks the whole file before anything is written: one bad record and nothing changes.
const parseCollections = (collections) => {
  if (!collections || typeof collections !== "object") throw invalid("collections", "missing");
  const result = {};
  for (const [collection, schema] of Object.entries(entitySchemas)) {
    const items = collections[collection] ?? [];
    if (!Array.isArray(items)) throw invalid(collection, "not a list");
    const seen = new Set();
    result[collection] = items.map((item, index) => {
      const id = item?.id;
      if (typeof id !== "string" || !ID_PATTERN.test(id) || seen.has(id)) throw invalid(`${collection}.${index}.id`, "bad or repeated id");
      seen.add(id);
      const parsed = schema.safeParse(item);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw invalid(`${collection}.${index}.${issue.path.join(".")}`, issue.message);
      }
      return { id, data: parsed.data };
    });
  }
  // A person can only belong to a group of the same backup.
  const groups = new Set(result.groups.map(({ id }) => id));
  for (const { data } of result.people) if (data.groupId && !groups.has(data.groupId)) data.groupId = null;
  return result;
};

// Ids are global keys. A backup of another account restored here could carry ids that account still uses: those
// records get new ids, and people follow their groups.
const remapForeignIds = async (userId, parsed) => {
  const map = new Map();
  for (const [collection, Model] of Object.entries(SYNCED_MODELS)) {
    const ids = parsed[collection].map((item) => item.id);
    const taken = await Model.find({ _id: { $in: ids }, userId: { $ne: userId } }).select("_id").lean();
    if (!taken.length) continue;
    const renamed = new Map(taken.map((doc) => [doc._id, crypto.randomUUID()]));
    for (const item of parsed[collection]) item.id = renamed.get(item.id) ?? item.id;
    if (collection === "groups") renamed.forEach((to, from) => map.set(from, to));
  }
  for (const { data } of parsed.people) data.groupId = map.get(data.groupId) ?? data.groupId;
};

export const restoreBackup = (userId, body) =>
  withUserLock(userId, async () => {
    if (body?.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new AppError(400, "backup.version");
    const parsed = parseCollections(body.collections);
    const settings = body.settings ? settingsSchema.safeParse(body.settings) : null;
    if (settings && !settings.success) throw invalid("settings", settings.error.issues[0].message);

    await remapForeignIds(userId, parsed);

    // What the account has now, to put back if writing the backup fails halfway.
    const before = {};
    for (const [collection, Model] of Object.entries(SYNCED_MODELS)) before[collection] = await Model.find({ userId }).lean();

    const total = Object.values(parsed).reduce((sum, items) => sum + items.length, 0);
    let seq = await reserveSeq(userId, total);
    try {
      for (const [collection, Model] of Object.entries(SYNCED_MODELS)) {
        await Model.deleteMany({ userId });
        await Model.insertMany(parsed[collection].map(({ id, data }) => ({ _id: id, userId, seq: ++seq, deletedAt: null, ...data })));
      }
    } catch (error) {
      for (const [collection, Model] of Object.entries(SYNCED_MODELS)) {
        await Model.deleteMany({ userId });
        if (before[collection].length) await Model.insertMany(before[collection]);
      }
      if (error?.code === 11000) throw new AppError(409, "backup.conflict");
      throw error;
    }

    const set = {};
    for (const [key, value] of Object.entries(settings?.data ?? {})) set[`settings.${key}`] = value;
    // Other devices see a new epoch and download everything again.
    const user = await UserModel.findByIdAndUpdate(userId, { $inc: { dataEpoch: 1 }, $set: set }, { returnDocument: "after" });
    return { user: user.toPublic() };
  });
