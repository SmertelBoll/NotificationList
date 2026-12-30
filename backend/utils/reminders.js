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

const HOUR_MS = 3_600_000;

// Reminders with from < moment <= to, in the time zone. expiresAt: when the text stops being true ("tomorrow" at
// midnight, an event's reminder at its start).
export const dueReminders = ({ people, groups, events }, settings, { from, to, timeZone }) => {
  const byId = new Map(groups.map((group) => [group._id ?? group.id, group]));
  const today = localDateAt(from, timeZone);
  const lastDay = localDateAt(to, timeZone);
  const due = [];

  const add = (plan, date, eventTime, item) => {
    const time = plan.time ?? settings.reminderTime;
    const start = eventTime ? momentIn(date, eventTime, timeZone) : Infinity;
    for (const daysLeft of new Set(plan.days)) {
      const day = addDays(date, -daysLeft);
      // Turning a time into a moment is the slow part: only for the day or two in question.
      if (day < today || day > lastDay) continue;
      const when = momentIn(day, time, timeZone);
      if (when <= from || when > to || when >= start) continue;
      due.push({ ...item, id: `${item.id}:${daysLeft}`, date, daysLeft, when, expiresAt: Math.min(momentIn(addDays(day, 1), "00:00", timeZone), start) });
    }
    if (plan.hourBefore && eventTime) {
      const when = start - HOUR_MS;
      if (when > from && when <= to) due.push({ ...item, id: `${item.id}:h`, date, daysLeft: null, when, expiresAt: start });
    }
  };

  for (const person of people) {
    const id = person._id ?? person.id;
    const plan = person.reminder ?? byId.get(person.groupId)?.reminder ?? settings.birthdayReminder;
    for (const date of nextBirthdays(person, today, settings.leapDay)) {
      if (person.doneYear === Number(date.slice(0, 4))) continue;
      add(plan, date, null, { id: `p:${id}:${date}`, kind: "person", item: person, itemId: id, age: ageOn(person, date) });
    }
  }
  for (const event of events) {
    if (event.date < today) continue;
    const id = event._id ?? event.id;
    add(event.reminder ?? settings.eventReminder, event.date, event.time, { id: `e:${id}:${event.date}`, kind: "event", item: event, itemId: id, age: null });
  }
  return due.sort((a, b) => a.when - b.when);
};
