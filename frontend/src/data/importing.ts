import type { EventItem, Group, Person, ReminderPlan, Repeat } from "./types";
import { parseLocalDate, toLocalDate } from "../utils/dates.ts";

// Adding from a backup file what isn't here yet: nothing here is changed or deleted, unlike restoring.
// The same limits as the server's (backend/validations): what it would refuse isn't taken at all.

type Raw = Record<string, unknown>;
type Records = { groups: Group[]; people: Person[]; events: EventItem[] };

const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const isName = (value: unknown, max: number): value is string => isText(value, max) && value.trim() !== "";
const isInteger = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
const isColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
const isTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && toLocalDate(parseLocalDate(value)) === value;
const yearOr = (value: unknown, max: number) => (isInteger(value, 1900, max) ? value : null);

const readPlan = (raw: unknown): ReminderPlan | null => {
  if (!isObject(raw) || !isName(raw.preset, 32) || !Array.isArray(raw.days) || raw.days.length > 40 || !raw.days.every((day) => isInteger(day, 0, 365))) return null;
  return { preset: raw.preset, days: raw.days, hourBefore: raw.hourBefore === true, time: isTime(raw.time) ? raw.time : null };
};

const readRepeat = (raw: unknown): Repeat | null =>
  isObject(raw) && ["day", "week", "month", "year"].includes(raw.unit as string) && isInteger(raw.every, 1, 99) ? { unit: raw.unit as Repeat["unit"], every: raw.every } : null;

const same = (...parts: unknown[]) => JSON.stringify(parts.map((part) => (typeof part === "string" ? part.trim().toLowerCase() : (part ?? null))));
const groupKey = (group: Group) => same(group.name);
const personKey = (person: Person) => same(person.name, person.day, person.month);
const eventKey = (event: EventItem) => same(event.title, event.date, event.time, event.repeat && [event.repeat.unit, event.repeat.every]);

// New records get new ids: the server doesn't take back an id that was deleted or belongs to another account.
export const planImport = (file: Partial<Record<keyof Records, unknown>>, here: Records, newId: () => string): Records => {
  const rows = (name: keyof Records) => (Array.isArray(file[name]) ? file[name].filter(isObject) : []);

  const groupIds = new Map(here.groups.map((group) => [groupKey(group), group.id]));
  // Ids in the file -> ids here.
  const moved = new Map<unknown, string>();
  const groups: Group[] = [];
  for (const raw of rows("groups")) {
    if (!isName(raw.name, 40) || !isName(raw.icon, 64) || !isColor(raw.color)) continue;
    const group: Group = {
      id: newId(), name: raw.name.trim(), icon: raw.icon.trim(), color: raw.color, reminder: readPlan(raw.reminder),
      // Among groups already here the numbers of the file mean nothing: those go last.
      order: !here.groups.length && isInteger(raw.order, 0, 100_000) ? raw.order : null,
    };
    const known = groupIds.get(groupKey(group));
    moved.set(raw.id, known ?? group.id);
    if (known) continue;
    groupIds.set(groupKey(group), group.id);
    groups.push(group);
  }

  const peopleKeys = new Set(here.people.map(personKey));
  const people: Person[] = [];
  for (const raw of rows("people")) {
    const { name, day, month } = raw;
    const year = yearOr(raw.year, 2200);
    if (!isName(name, 80) || !isInteger(month, 1, 12) || !isInteger(day, 1, new Date(year ?? 2000, month, 0).getDate())) continue;
    const person: Person = {
      id: newId(), name: name.trim(), day, month, year,
      color: isColor(raw.color) ? raw.color : null,
      groupId: moved.get(raw.groupId) ?? null,
      reminder: readPlan(raw.reminder),
      note: isText(raw.note, 2000) ? raw.note : "",
      doneYear: yearOr(raw.doneYear, 2300),
    };
    if (peopleKeys.has(personKey(person))) continue;
    peopleKeys.add(personKey(person));
    people.push(person);
  }

  const eventKeys = new Set(here.events.map(eventKey));
  const events: EventItem[] = [];
  for (const raw of rows("events")) {
    if (!isName(raw.title, 80) || !isDate(raw.date) || !isColor(raw.color)) continue;
    const event: EventItem = {
      id: newId(), title: raw.title.trim(), date: raw.date, color: raw.color,
      time: isTime(raw.time) ? raw.time : null,
      repeat: readRepeat(raw.repeat),
      reminder: readPlan(raw.reminder),
      note: isText(raw.note, 2000) ? raw.note : "",
    };
    if (eventKeys.has(eventKey(event))) continue;
    eventKeys.add(eventKey(event));
    events.push(event);
  }
  return { groups, people, events };
};
