import type { EventItem, Repeat } from "./types";
import { addDays, parseLocalDate, toLocalDate } from "../utils/dates.ts";

// Dates of regular events. The server has the same rules (backend/utils/reminders.js).

// What the form offers; names: "repeat.<unit><every>" in the dictionary.
export const REPEATS: Repeat[] = [
  { unit: "day", every: 1 },
  { unit: "week", every: 1 },
  { unit: "week", every: 2 },
  { unit: "month", every: 1 },
  { unit: "month", every: 3 },
  { unit: "month", every: 6 },
  { unit: "year", every: 1 },
];
export const repeatId = ({ unit, every }: Repeat) => `${unit}${every}`;

const MIN_DAYS = { day: 1, week: 7, month: 28, year: 365 };
// The shortest time from one date to the next.
export const repeatDays = ({ unit, every }: Repeat) => MIN_DAYS[unit] * every;

// The 31st becomes the last day of a shorter month, and is the 31st again after it.
const addMonths = (date: string, count: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(year, month + count, 0, 12);
  return toLocalDate(new Date(last.getFullYear(), last.getMonth(), Math.min(day, last.getDate()), 12));
};

const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

// The event's dates from `from` to `to`, both included; a one-time event has one.
export const datesOf = ({ date, repeat }: Pick<EventItem, "date" | "repeat">, from: string, to: string, limit = Infinity) => {
  if (!repeat) return date >= from && date <= to ? [date] : [];
  const byMonth = repeat.unit === "month" || repeat.unit === "year";
  const step = repeat.every * (repeat.unit === "week" ? 7 : repeat.unit === "year" ? 12 : 1);
  const gap = byMonth ? monthsBetween(date, from) : Math.round((parseLocalDate(from).getTime() - parseLocalDate(date).getTime()) / 86_400_000);
  const dates: string[] = [];
  for (let n = Math.max(0, Math.floor(gap / step)); dates.length < limit; n += 1) {
    const next = byMonth ? addMonths(date, n * step) : addDays(date, n * step);
    if (next > to) break;
    if (next >= from) dates.push(next);
  }
  return dates;
};

// When a regular event is next; today's counts until its time.
export const nextDate = (event: Pick<EventItem, "date" | "time" | "repeat">, now: Date) => {
  if (!event.repeat) return event.date;
  const today = toLocalDate(now);
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return datesOf(event, event.time && event.time <= time ? addDays(today, 1) : today, "9999-12-31", 1)[0];
};
