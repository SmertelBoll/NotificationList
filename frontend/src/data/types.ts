// Records as the app keeps them; the same fields as the backend schemas (backend/validations/entities.js).
// Dates are local "YYYY-MM-DD".

type Base = {
  id: string;
  // Set by the server; absent on a record made offline that hasn't synced yet.
  createdAt?: string;
  updatedAt?: string;
};

// When to remind: `days` before the date (0 = on the day). `preset` only names the ready-made type for the app to
// show. time null = the user's usual reminder time. hourBefore: events with a time only.
export type ReminderPlan = { preset: string; days: number[]; hourBefore: boolean; time: string | null };

export type Group = Base & {
  name: string;
  icon: string;
  color: string;
  // null: the user's default.
  reminder: ReminderPlan | null;
};

export type Person = Base & {
  name: string;
  day: number;
  month: number;
  year: number | null;
  groupId: string | null;
  // null: as in the group, or the user's default.
  reminder: ReminderPlan | null;
  note: string;
  // The year whose birthday needs no more reminders.
  doneYear: number | null;
};

// A one-time event. It counts as archived once its date and time have passed; nothing is written for that.
export type EventItem = Base & {
  title: string;
  date: string;
  time: string | null;
  color: string;
  reminder: ReminderPlan | null;
  note: string;
};

export type EntityMap = { groups: Group; people: Person; events: EventItem };
export type Collection = keyof EntityMap;
export const COLLECTIONS: Collection[] = ["groups", "people", "events"];
