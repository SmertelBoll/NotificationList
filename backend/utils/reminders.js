import { localDateAt, momentIn } from "./timeZone.js";

// Which reminders are due. The same rules as frontend/src/data/{birthdays,reminders}.ts, which the Android app
// schedules by itself: frontend/scripts/push.test.mts checks that the two agree.

const pad = (value) => String(value).padStart(2, "0");

export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const birthdayIn = ({ day, month }, year, leapDay) => {
  if (month === 2 && day === 29 && !isLeapYear(year)) return leapDay === "mar1" ? `${year}-03-01` : `${year}-02-28`;
  return `${year}-${pad(month)}-${pad(day)}`;
};

const nextBirthdays = (person, today, leapDay) => {
  const year = Number(today.slice(0, 4));
  const first = birthdayIn(person, year, leapDay) >= today ? year : year + 1;
  return [birthdayIn(person, first, leapDay), birthdayIn(person, first + 1, leapDay)];
};

const ageOn = ({ year }, date) => {
  const age = year ? Number(date.slice(0, 4)) - year : 0;
  return age > 0 ? age : null;
};

const MIN_DAYS = { day: 1, week: 7, month: 28, year: 365 };

const addMonths = (date, count) => {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + count, 0));
  return `${last.toISOString().slice(0, 8)}${pad(Math.min(day, last.getUTCDate()))}`;
};

const monthsBetween = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

// The event's dates from `from` to `to`; a one-time event has one.
const datesOf = ({ date, repeat }, from, to) => {
  if (!repeat) return date >= from && date <= to ? [date] : [];
  const byMonth = repeat.unit === "month" || repeat.unit === "year";
  const step = repeat.every * (repeat.unit === "week" ? 7 : repeat.unit === "year" ? 12 : 1);
  const gap = byMonth ? monthsBetween(date, from) : (Date.parse(from) - Date.parse(date)) / 86_400_000;
  const dates = [];
  for (let n = Math.max(0, Math.floor(gap / step)); ; n += 1) {
    const next = byMonth ? addMonths(date, n * step) : addDays(date, n * step);
    if (next > to) return dates;
    if (next >= from) dates.push(next);
  }
};

// Days shorter than the time between two dates, or the closest one if none is.
const daysFor = (days, repeat) => {
  if (!repeat || !days.length) return days;
  const short = days.filter((day) => day < MIN_DAYS[repeat.unit] * repeat.every);
  return short.length ? short : [Math.min(...days)];
};

const HOUR_MS = 3_600_000;

// Reminders with from < moment <= to, in the time zone. expiresAt: when the text stops being true ("tomorrow" at
// midnight, an event's reminder at its start).
export const dueReminders = ({ people, groups, events }, settings, { from, to, timeZone }) => {
  const byId = new Map(groups.map((group) => [group._id ?? group.id, group]));
  const today = localDateAt(from, timeZone);
  const lastDay = localDateAt(to, timeZone);
  const due = [];

  const add = (plan, date, eventTime, item, repeat) => {
    const time = plan.time ?? settings.reminderTime;
    const start = eventTime ? momentIn(date, eventTime, timeZone) : Infinity;
    for (const daysLeft of new Set(daysFor(plan.days, repeat))) {
      const day = addDays(date, -daysLeft);
      // Turning a time into a moment is the slow part: only for the day or two in question.
      if (day < today || day > lastDay) continue;
      // A regular event with a time reminds on the day at that very time.
      const atStart = Boolean(repeat && eventTime && !plan.time && daysLeft === 0);
      const when = atStart ? start : momentIn(day, time, timeZone);
      if (when <= from || when > to || when > start || (when === start && !repeat)) continue;
      const midnight = momentIn(addDays(day, 1), "00:00", timeZone);
      due.push({ ...item, id: `${item.id}:${daysLeft}`, date, daysLeft, when, expiresAt: when === start ? midnight : Math.min(midnight, start) });
    }
    if (plan.hourBefore && eventTime) {
      const when = start - HOUR_MS;
      if (when > from && when <= to) due.push({ ...item, id: `${item.id}:h`, date, daysLeft: null, when, expiresAt: start });
    }
  };

  for (const person of people) {
    const id = person._id ?? person.id;
    const group = byId.get(person.groupId);
    const plan = person.reminder ?? group?.reminder ?? settings.birthdayReminder;
    for (const date of nextBirthdays(person, today, settings.leapDay)) {
      if (person.doneYear === Number(date.slice(0, 4))) continue;
      add(plan, date, null, { id: `p:${id}:${date}`, kind: "person", item: person, itemId: id, age: ageOn(person, date), groupName: group?.name });
    }
  }
  for (const event of events) {
    const id = event._id ?? event.id;
    const plan = event.reminder ?? settings.eventReminder;
    // One day more: "an hour before" can fall on the day before.
    const until = addDays(lastDay, Math.max(1, ...plan.days));
    for (const date of datesOf(event, today, until)) {
      add(plan, date, event.time, { id: `e:${id}:${date}`, kind: "event", item: event, itemId: id, age: null }, event.repeat);
    }
  }
  return due.sort((a, b) => a.when - b.when);
};
