import type { EventItem, Person } from "./types";
import { compareIso, toLocalDate } from "../utils/dates.ts";
import { datesOf, nextDate } from "./repeats.ts";

// Dates of birthdays and what the list and the calendar show.

export type LeapDay = "feb28" | "mar1";

const pad = (value: number) => String(value).padStart(2, "0");

export const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// Without a year 29 February is a possible birthday.
export const daysInMonth = (month: number, year: number | null) => new Date(year ?? 2000, month, 0, 12).getDate();

// The day this birthday is celebrated in a year. 29 February moves in years that don't have it.
export const birthdayIn = ({ day, month }: Pick<Person, "day" | "month">, year: number, leapDay: LeapDay) => {
  if (month === 2 && day === 29 && !isLeapYear(year)) return leapDay === "mar1" ? `${year}-03-01` : `${year}-02-28`;
  return `${year}-${pad(month)}-${pad(day)}`;
};

type BirthDate = Pick<Person, "day" | "month" | "year">;

// The next `count` birthdays, today's included.
export const occurrencesFrom = (person: BirthDate, today: string, count: number, leapDay: LeapDay) => {
  const year = Number(today.slice(0, 4));
  const first = compareIso(birthdayIn(person, year, leapDay), today) >= 0 ? year : year + 1;
  return Array.from({ length: count }, (_, i) => birthdayIn(person, first + i, leapDay));
};

export const nextBirthday = (person: BirthDate, today: string, leapDay: LeapDay) => occurrencesFrom(person, today, 1, leapDay)[0];

// How old they turn on that birthday; null without a year, and for the day of birth itself.
export const ageOn = ({ year }: Pick<Person, "year">, date: string) => {
  const age = year === null ? 0 : Number(date.slice(0, 4)) - year;
  return age > 0 ? age : null;
};

// Round birthdays, and 18.
export const isMilestone = (age: number | null) => age !== null && (age === 18 || age % 10 === 0);

// Whole days between two dates; UTC, so a clock change in between doesn't matter.
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// A regular event is never over. One without a time lasts until the end of its day; one with a time until that minute.
export const isPast = (event: Pick<EventItem, "date" | "time" | "repeat">, now: Date) => {
  if (event.repeat) return false;
  const today = toLocalDate(now);
  if (event.date !== today) return event.date < today;
  return event.time !== null && event.time <= `${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

export type Occasion = { key: string; date: string } & (
  | { kind: "person"; person: Person; age: number | null }
  | { kind: "event"; event: EventItem }
);

const nameOf = (item: Occasion) => (item.kind === "person" ? item.person.name : item.event.title);
// Events with a time go by it, after the birthdays of the day.
const orderOf = (item: Occasion) => (item.kind === "person" ? "0" : `1${item.event.time ?? ""}`);

const byDate = (a: Occasion, b: Occasion) => compareIso(a.date, b.date) || compareIso(orderOf(a), orderOf(b)) || nameOf(a).localeCompare(nameOf(b));

// Everything of one year, by date.
export const occasionsOfYear = (people: Person[], events: EventItem[], year: number, leapDay: LeapDay): Occasion[] => {
  const list: Occasion[] = [];
  for (const person of people) {
    // Nobody has birthdays before they are born.
    if (person.year !== null && year < person.year) continue;
    const date = birthdayIn(person, year, leapDay);
    list.push({ key: `${person.id}:${year}`, date, kind: "person", person, age: ageOn(person, date) });
  }
  for (const event of events) {
    for (const date of datesOf(event, `${year}-01-01`, `${year}-12-31`)) list.push({ key: event.repeat ? `${event.id}:${date}` : event.id, date, kind: "event", event });
  }
  return list.sort(byDate);
};

export type MonthBlock = { key: string; year: number; month: number; items: Occasion[] };

// Occasions already in order, a block per month.
export const byMonth = (items: Occasion[]) => {
  const blocks: MonthBlock[] = [];
  for (const item of items) {
    const key = item.date.slice(0, 7);
    if (blocks.at(-1)?.key !== key) blocks.push({ key, year: Number(key.slice(0, 4)), month: Number(key.slice(5)) - 1, items: [] });
    blocks.at(-1)!.items.push(item);
  }
  return blocks;
};

// The Birthdays list: from today on, `years` years ahead, one block per month that has anything.
export const upcomingBirthdays = (people: Person[], today: string, years: number, leapDay: LeapDay) => {
  const thisYear = Number(today.slice(0, 4));
  const all = Array.from({ length: years + 1 }, (_, i) => occasionsOfYear(people, [], thisYear + i, leapDay)).flat();
  return byMonth(all.filter((item) => item.date >= today));
};

// The Reminders list: a regular event is there once, with its next date, as a daily one would bury the rest.
export const upcomingEvents = (events: EventItem[], now: Date) =>
  byMonth(
    events
      .filter((event) => !isPast(event, now))
      .map((event): Occasion => ({ key: event.id, date: nextDate(event, now), kind: "event", event }))
      .sort(byDate)
  );

// "Кума Оля" -> "К"; an emoji or a letter with marks stays whole.
export const initialOf = (name: string) => (Array.from(name.trim())[0] ?? "?").toLocaleUpperCase();

export type DayMark = { key: string; kind: "person" | "event"; letter: string; item: Occasion };

// A calendar cell has room for four marks; with more, three and "+N".
export const CELL_MARKS = 4;
export const dayMarks = (items: Occasion[]) => {
  const shown = items.length > CELL_MARKS ? items.slice(0, CELL_MARKS - 1) : items;
  return {
    marks: shown.map((item): DayMark => ({ key: item.key, kind: item.kind, letter: initialOf(nameOf(item)), item })),
    more: items.length - shown.length,
  };
};
