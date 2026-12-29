import type { EventItem, Group, Person, ReminderPlan } from "./types";
import { addDays, compareIso } from "../utils/dates.ts";
import { ageOn, occurrencesFrom, type LeapDay } from "./birthdays.ts";

// The ready-made reminder types, from "nothing" to "start two months ahead". Names and hints: "plan.<id>" and
// "plan.<id>.hint" in the dictionary. Days are counted back from the date; 0 is the day itself.
export const PRESETS: { id: string; days: number[]; hourBefore?: boolean; eventOnly?: boolean }[] = [
  { id: "none", days: [] },
  { id: "sameDay", days: [0] },
  { id: "hourBefore", days: [], hourBefore: true, eventOnly: true },
  { id: "dayBeforeOnly", days: [1] },
  { id: "dayBefore", days: [1, 0] },
  { id: "threeDaily", days: [3, 2, 1, 0] },
  { id: "weekAndDay", days: [7, 1, 0] },
  { id: "weekDaily", days: [7, 6, 5, 4, 3, 2, 1, 0] },
  { id: "twoWeeks", days: [14, 7, 3, 1, 0] },
  { id: "monthWeekly", days: [28, 21, 14, 7, 0] },
  { id: "gift", days: [28, 21, 14, 7, 3, 2, 1, 0] },
  { id: "twoMonths", days: [60, 45, 30, 21, 14, 7, 3, 1, 0] },
];
export const CUSTOM_PRESET = "custom";
// Offered as buttons when the user puts a type together by hand.
export const CUSTOM_DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 28, 30, 45, 60, 90];

export const planOf = (id: string, time: string | null = null): ReminderPlan => {
  const preset = PRESETS.find((item) => item.id === id);
  return { preset: id, days: [...(preset?.days ?? [])], hourBefore: preset?.hourBefore ?? false, time };
};

export const DEFAULT_BIRTHDAY_PLAN = planOf("weekAndDay");
export const DEFAULT_EVENT_PLAN = planOf("dayBefore");

export type ReminderDefaults = { reminderTime: string; birthdayReminder: ReminderPlan; eventReminder: ReminderPlan };

// A person's own type, else their group's, else the user's default.
export const personPlan = (person: Person, groups: Map<string, Group>, defaults: ReminderDefaults) =>
  person.reminder ?? (person.groupId ? groups.get(person.groupId)?.reminder : null) ?? defaults.birthdayReminder;

export const eventPlan = (event: EventItem, defaults: ReminderDefaults) => event.reminder ?? defaults.eventReminder;

export const momentOf = (date: string, time: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes).getTime();
};

// Moments of one plan for one date, earliest first. daysLeft null: the "in an hour" reminder.
// An event's reminders never come after the event itself.
export const planMoments = (plan: ReminderPlan, date: string, usualTime: string, eventTime: string | null = null) => {
  const time = plan.time ?? usualTime;
  const start = eventTime ? momentOf(date, eventTime) : null;
  const moments: { when: number; daysLeft: number | null }[] = [...new Set(plan.days)]
    .map((daysLeft) => ({ when: momentOf(addDays(date, -daysLeft), time), daysLeft }))
    .filter(({ when }) => start === null || when < start);
  if (plan.hourBefore && start !== null) moments.push({ when: start - 60 * 60 * 1000, daysLeft: null });
  return moments.sort((a, b) => a.when - b.when);
};

export type PlannedReminder = {
  id: string;
  when: number;
  daysLeft: number | null;
  date: string;
} & ({ kind: "person"; person: Person; age: number | null } | { kind: "event"; event: EventItem });

// Every reminder still ahead, soonest first, at most `limit`. Two birthdays of each person are looked at: with a plan
// that starts months ahead, next year's reminders can begin soon after this year's birthday.
export const planReminders = (
  { people, groups, events }: { people: Person[]; groups: Group[]; events: EventItem[] },
  defaults: ReminderDefaults,
  { now, today, leapDay, limit }: { now: number; today: string; leapDay: LeapDay; limit: number }
): PlannedReminder[] => {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const planned: PlannedReminder[] = [];
  for (const person of people) {
    const plan = personPlan(person, byId, defaults);
    for (const date of occurrencesFrom(person, today, 2, leapDay)) {
      if (person.doneYear === Number(date.slice(0, 4))) continue;
      for (const { when, daysLeft } of planMoments(plan, date, defaults.reminderTime)) {
        planned.push({ id: `p:${person.id}:${date}:${daysLeft}`, when, daysLeft, date, kind: "person", person, age: ageOn(person, date) });
      }
    }
  }
  for (const event of events) {
    if (compareIso(event.date, today) < 0) continue;
    for (const { when, daysLeft } of planMoments(eventPlan(event, defaults), event.date, defaults.reminderTime, event.time)) {
      planned.push({ id: `e:${event.id}:${event.date}:${daysLeft ?? "h"}`, when, daysLeft, date: event.date, kind: "event", event });
    }
  }
  return planned.filter((item) => item.when > now).sort((a, b) => a.when - b.when).slice(0, limit);
};
