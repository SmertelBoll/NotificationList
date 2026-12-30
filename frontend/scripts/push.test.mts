import { it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { planOf, planReminders } from "../src/data/reminders.ts";
import type { EventItem, Group, Person } from "../src/data/types.ts";
// The server is plain JS and deployed on its own.
// @ts-ignore
import { dueReminders } from "../../backend/utils/reminders.js";
// @ts-ignore
import { pushTexts, target } from "./push-texts.mjs";

it("the server has the same notification texts (npm run push:texts)", () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(target, "utf8")), pushTexts());
});

it("the server and the app work out the same reminders", () => {
  const DAY = 86_400_000;
  const now = new Date(2027, 1, 20, 12).getTime();
  const to = now + 200 * DAY;
  const plans = [[], [0], [], [1], [1, 0], [3, 2, 1, 0], [7, 1, 0], [7, 6, 5, 4, 3, 2, 1, 0], [14, 7, 3, 1, 0], [28, 21, 14, 7, 0], [60, 45, 30, 21, 14, 7, 3, 1, 0]].map((days, i) => planOf(days, i % 3 ? null : "18:30", i % 4 === 2));
  const groups = plans.slice(0, 4).map((reminder, i) => ({ id: `g${i}`, name: "", icon: "", color: "", reminder: i ? reminder : null })) as Group[];
  const people = Array.from({ length: 60 }, (_, i) => ({
    id: `p${i}`, name: "", note: "", day: i === 0 ? 29 : (i % 28) + 1, month: i === 0 ? 2 : (i % 12) + 1, year: i % 2 ? 1980 + i : null,
    groupId: i % 3 ? `g${i % 6}` : null, reminder: i % 4 ? null : plans[i % plans.length], doneYear: i % 7 ? null : 2027,
  })) as Person[];
  const events = Array.from({ length: 30 }, (_, i) => ({
    id: `e${i}`, title: "", note: "", color: "", date: `2027-0${(i % 7) + 2}-1${i % 9}`, time: i % 2 ? `${String(i % 24).padStart(2, "0")}:15` : null, reminder: plans[i % plans.length],
    repeat: i % 3 ? { unit: (["day", "week", "month", "year"] as const)[i % 4], every: (i % 5) + 1 } : null,
  })) as EventItem[];
  // Begun long ago, on the last day of a month.
  events.push({ ...events[1], id: "old", date: "2025-08-31", repeat: { unit: "month", every: 1 } });
  const settings = { reminderTime: "09:00", birthdayReminder: planOf([7, 1, 0]), eventReminder: planOf([1, 0]), leapDay: "mar1" as const };
  const app = planReminders({ people, groups, events }, settings, { now, today: "2027-02-20", leapDay: "mar1", limit: 1e6 })
    .filter((item) => item.when <= to)
    .map((item) => `${item.id} ${item.when}`);
  const server = dueReminders({ people, groups, events }, settings, { from: now, to, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }).map(
    (item: { id: string; when: number }) => `${item.id} ${item.when}`
  );
  assert.ok(app.length > 50, String(app.length));
  assert.deepEqual(server.sort(), app.sort());
});
