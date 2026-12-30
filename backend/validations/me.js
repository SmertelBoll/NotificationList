import { z } from "zod";
import { DATE_FORMATS } from "../utils/dateFormats.js";
import { LANGUAGE_CODES } from "../utils/languages.js";
import { color, icon, reminderPlan, time } from "./common.js";

export const settingsSchema = z
  .object({
    notifications: z.boolean(),
    reminderTime: time,
    birthdayReminder: reminderPlan,
    eventReminder: reminderPlan,
    showAge: z.boolean(),
    showBirthdays: z.boolean(),
    showEvents: z.boolean(),
    showRegular: z.boolean(),
    leapDay: z.enum(["feb28", "mar1"]),
    firstDayOfWeek: z.number().int().min(0).max(6),
    dateFormat: z.enum(DATE_FORMATS),
  })
  .partial();

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(50),
    avatar: z.object({ icon, color }),
    language: z.enum(LANGUAGE_CODES),
    theme: z.enum(["system", "light", "dark"]),
    settings: settingsSchema,
  })
  .partial();

export const renameSessionSchema = z.object({ name: z.string().trim().min(1).max(60).nullable() });
