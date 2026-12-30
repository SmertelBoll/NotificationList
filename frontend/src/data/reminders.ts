import type { EventItem, Group, Person, ReminderPlan, Repeat } from "./types";
import { addDays } from "../utils/dates.ts";
import { datesOf, repeatDays } from "./repeats.ts";
import { ageOn, occurrencesFrom, type LeapDay } from "./birthdays.ts";

// The days offered as buttons, counted back from the date; 0 is the day itself. There are no ready-made types: the
// user puts every plan together.
export const DAY_CHOICES = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 28, 30, 45, 60, 90];

export const planOf = (days: number[], time: string | null = null, hourBefore = false): ReminderPlan => ({ preset: "custom", days, hourBefore, time });

// Until the user picks their own in the settings.
export const DEFAULT_BIRTHDAY_PLAN = planOf([7, 1, 0]);
export const DEFAULT_EVENT_PLAN = planOf([1, 0]);

export type ReminderDefaults = { reminderTime: string; birthdayReminder: ReminderPlan; eventReminder: ReminderPlan };

// A person's own plan, else their group's, else the user's default.
export const personPlan = (person: Person, groups: Map<string, Group>, defaults: ReminderDefaults) =>
  person.reminder ?? (person.groupId ? groups.get(person.groupId)?.reminder : null) ?? defaults.birthdayReminder;

export const eventPlan = (event: EventItem, defaults: ReminderDefaults) => event.reminder ?? defaults.eventReminder;

export const momentOf = (date: string, time: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes).getTime();
};

// "A week before" makes no sense for something that comes every day: only days shorter than the time between two dates
// stay, or the closest one if none is.
const daysFor = (days: number[], repeat: Repeat | null | undefined) => {
  if (!repeat || !days.length) return days;
  const short = days.filter((day) => day < repeatDays(repeat));
  return short.length ? short : [Math.min(...days)];
};

// Moments of one plan for one date, earliest first. daysLeft null: the "in an hour" reminder.
// An event's reminders never come after the event itself. A regular one with a time (medicine at 8:00) reminds on the
// day at that very time, unless the plan has a time of its own.
export const planMoments = (plan: ReminderPlan, date: string, usualTime: string, eventTime: string | null = null, repeat: Repeat | null = null) => {
  const time = plan.time ?? usualTime;
  const start = eventTime ? momentOf(date, eventTime) : null;
  const moments: { when: number; daysLeft: number | null }[] = [...new Set(daysFor(plan.days, repeat))]
    .map((daysLeft) => ({ when: repeat && eventTime && !plan.time && daysLeft === 0 ? momentOf(date, eventTime) : momentOf(addDays(date, -daysLeft), time), daysLeft }))
    .filter(({ when }) => start === null || when < start || (repeat && when === start));
  if (plan.hourBefore && start !== null) moments.push({ when: start - 60 * 60 * 1000, daysLeft: null });
  return moments.sort((a, b) => a.when - b.when);
};

export type PlannedReminder = {
  id: string;
  when: number;
  daysLeft: number | null;
  date: string;
} & ({ kind: "person"; person: Person; age: number | null } | { kind: "event"; event: EventItem });

// Regular events are looked at this far ahead: a yearly one with a reminder months before is always within it.
const REPEAT_DAYS_AHEAD = 800;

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
    for (const date of datesOf(event, today, event.repeat ? addDays(today, REPEAT_DAYS_AHEAD) : "9999-12-31")) {
      for (const { when, daysLeft } of planMoments(eventPlan(event, defaults), date, defaults.reminderTime, event.time, event.repeat)) {
        planned.push({ id: `e:${event.id}:${date}:${daysLeft ?? "h"}`, when, daysLeft, date, kind: "event", event });
      }
    }
  }
  return planned.filter((item) => item.when > now).sort((a, b) => a.when - b.when).slice(0, limit);
};
