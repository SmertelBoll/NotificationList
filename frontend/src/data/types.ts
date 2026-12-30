// Records as the app keeps them; the same fields as the backend schemas (backend/validations/entities.js).
// Dates are local "YYYY-MM-DD".

type Base = {
  id: string;
  // Set by the server; absent on a record made offline that hasn't synced yet.
  createdAt?: string;
  updatedAt?: string;
};

// When to remind: `days` before the date (0 = on the day). `preset` is left from the ready-made types there once
// were; the server still asks for it. time null = the user's usual reminder time. hourBefore: events with a time only.
export type ReminderPlan = { preset: string; days: number[]; hourBefore: boolean; time: string | null };

export type Group = Base & {
  name: string;
  icon: string;
  color: string;
  // null: the user's default.
  reminder: ReminderPlan | null;
  // The place among the groups; absent or null until they are moved.
  order?: number | null;
};

export type Person = Base & {
  name: string;
  day: number;
  month: number;
  year: number | null;
  // Absent or null: the group's color, or one picked from the id.
  color?: string | null;
  groupId: string | null;
  // null: as in the group, or the user's default.
  reminder: ReminderPlan | null;
  note: string;
  // The year whose birthday needs no more reminders.
  doneYear: number | null;
};

// Every so many days, weeks, months or years, counted from the event's date.
export type Repeat = { unit: "day" | "week" | "month" | "year"; every: number };

// An event: one-time, or regular with `repeat`. A one-time one counts as archived once its date and time have passed; nothing is written for that.
export type EventItem = Base & {
  title: string;
  // The first date, when it repeats.
  date: string;
  time: string | null;
  // Absent on records saved before regular events existed.
  repeat?: Repeat | null;
  color: string;
  reminder: ReminderPlan | null;
  note: string;
};

export type EntityMap = { groups: Group; people: Person; events: EventItem };
export type Collection = keyof EntityMap;
export const COLLECTIONS: Collection[] = ["groups", "people", "events"];
