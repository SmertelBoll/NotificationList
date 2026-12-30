import { z } from "zod";
import { color, icon, id, isBirthday, localDate, reminderPlan, time } from "./common.js";

const note = z.string().max(2000).default("");

// Full record as the client sends it on every upsert. Unknown keys are stripped, so a client can never set
// userId, seq or deletedAt.
export const entitySchemas = {
  groups: z.object({
    name: z.string().trim().min(1).max(40),
    icon,
    color,
    // null: the user's default for birthdays (settings.birthdayReminder).
    reminder: reminderPlan.nullable().default(null),
    // The place among the groups; null until the user moves them.
    order: z.number().int().min(0).max(100_000).nullable().default(null),
  }),
  people: z
    .object({
      name: z.string().trim().min(1).max(80),
      day: z.number().int().min(1).max(31),
      month: z.number().int().min(1).max(12),
      year: z.number().int().min(1900).max(2200).nullable().default(null),
      // null: the group's color, or one the app picks.
      color: color.nullable().default(null),
      groupId: id.nullable().default(null),
      // null: as in the group, or the user's default.
      reminder: reminderPlan.nullable().default(null),
      note,
      // The year whose birthday needs no more reminders (the gift is ready, greetings sent).
      doneYear: z.number().int().min(1900).max(2300).nullable().default(null),
    })
    .refine(isBirthday, { message: "no such date", path: ["day"] }),
  // One-time and regular events. Archived is not stored: a one-time event is in the archive once its date and time have passed.
  events: z.object({
    title: z.string().trim().min(1).max(80),
    date: localDate,
    // null: the whole day.
    time: time.nullable().default(null),
    // null: one time. Otherwise every so many days, weeks, months or years from `date` on.
    repeat: z
      .object({ unit: z.enum(["day", "week", "month", "year"]), every: z.number().int().min(1).max(99) })
      .nullable()
      .default(null),
    color,
    // null: the user's default for events (settings.eventReminder).
    reminder: reminderPlan.nullable().default(null),
    note,
  }),
};

export const SYNCED_COLLECTIONS = Object.keys(entitySchemas);

export const pushSchema = z.object({
  // The client's dataEpoch; a mismatch means "delete all data" happened elsewhere and these changes are stale.
  epoch: z.number().int().min(0),
  changes: z
    .array(
      z.object({
        collection: z.enum(SYNCED_COLLECTIONS),
        id,
        op: z.enum(["upsert", "delete"]),
        data: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .min(1)
    .max(500),
});

export const pullSchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
  epoch: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});
