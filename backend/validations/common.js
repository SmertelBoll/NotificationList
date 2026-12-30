import { z } from "zod";

export const id = z.string().trim().min(1).max(64);
export const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const icon = z.string().trim().min(1).max(64);
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
  }, "no such date");

// A birthday: the year is optional. Without it 29 February is allowed; with it the date must exist.
export const isBirthday = ({ day, month, year }) => day <= daysInMonth(year ?? 2000, month);

// When to remind. `preset` is left from the ready-made types there once were; what counts is `days`: how many days before
// the date, 0 = on the day itself. time null = the user's usual reminder time. hourBefore: events with a time only.
export const reminderPlan = z.object({
  preset: z.string().trim().min(1).max(32),
  days: z.array(z.number().int().min(0).max(365)).max(40),
  hourBefore: z.boolean().default(false),
  time: time.nullable().default(null),
});
