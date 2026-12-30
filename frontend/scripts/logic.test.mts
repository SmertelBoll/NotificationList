import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ageOn, birthdayIn, dayMarks, daysBetween, initialOf, isMilestone, isPast, nextBirthday, occasionsOfYear, upcomingBirthdays, upcomingEvents } from "../src/data/birthdays.ts";
import { personPlan, planMoments, planOf, planReminders } from "../src/data/reminders.ts";
import { moveGroup, sortGroups } from "../src/data/groups.ts";
import { planImport } from "../src/data/importing.ts";
import { datesOf, nextDate, REPEATS } from "../src/data/repeats.ts";
import type { EventItem, Group, Person } from "../src/data/types.ts";

const person = (over: Partial<Person> = {}): Person => ({ id: "p", name: "Оля", day: 5, month: 1, year: 1997, groupId: null, reminder: null, note: "", doneYear: null, ...over });
const event = (over: Partial<EventItem> = {}): EventItem => ({ id: "e", title: "Concert", date: "2026-12-30", time: "19:00", color: "#42a5f5", reminder: null, note: "", ...over });
const defaults = { reminderTime: "09:00", birthdayReminder: planOf([7, 1, 0]), eventReminder: planOf([1, 0]) };
const local = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

describe("birthdays", () => {
  it("next one: today counts, passed ones move to next year", () => {
    assert.equal(nextBirthday(person(), "2026-12-30", "feb28"), "2027-01-05");
    assert.equal(nextBirthday(person(), "2027-01-05", "feb28"), "2027-01-05");
    assert.equal(nextBirthday(person(), "2027-01-06", "feb28"), "2028-01-05");
  });
  it("29 February follows the setting outside leap years", () => {
    const leap = person({ day: 29, month: 2 });
    assert.equal(birthdayIn(leap, 2027, "feb28"), "2027-02-28");
    assert.equal(birthdayIn(leap, 2027, "mar1"), "2027-03-01");
    assert.equal(birthdayIn(leap, 2028, "mar1"), "2028-02-29");
    assert.equal(nextBirthday(leap, "2027-03-01", "mar1"), "2027-03-01");
  });
  it("age, milestones, days between, initials", () => {
    assert.equal(ageOn(person(), "2027-01-05"), 30);
    assert.equal(ageOn(person({ year: null }), "2027-01-05"), null);
    assert.equal(ageOn(person({ year: 2027 }), "2027-01-05"), null);
    assert.deepEqual([30, 18, 31, null].map(isMilestone), [true, true, false, false]);
    assert.equal(daysBetween("2027-03-01", "2027-04-01"), 31);
    assert.deepEqual(["  оля", "🎂 x", ""].map(initialOf), ["О", "🎂", "?"]);
  });
  it("months go on for years, starting today, and skip empty ones", () => {
    const blocks = upcomingBirthdays([person(), person({ id: "q", day: 30, month: 12 }), person({ id: "r", day: 1, month: 12 })], "2026-12-30", 2, "feb28");
    assert.deepEqual(blocks.map((b) => b.key), ["2026-12", "2027-01", "2027-12", "2028-01", "2028-12"]);
    assert.equal(blocks[0].items.length, 1);
    assert.equal(new Set(blocks.flatMap((b) => b.items.map((i) => i.key))).size, 7);
  });
  it("nobody is in the calendar before being born", () => assert.equal(occasionsOfYear([person()], [], 1996, "feb28").length, 0));
  it("a crowded day shows three marks and the rest as a number", () => {
    const day = (n: number) => dayMarks(occasionsOfYear(Array.from({ length: n }, (_, i) => person({ id: String(i) })), [], 2027, "feb28"));
    assert.deepEqual([day(4).marks.length, day(4).more], [4, 0]);
    assert.deepEqual([day(9).marks.length, day(9).more], [3, 6]);
  });
});

describe("events go to the archive once over", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);
  it("with a time: at that minute", () => assert.deepEqual([isPast(event(), at(18, 59)), isPast(event(), at(19))], [false, true]));
  it("without a time: the next day", () => assert.deepEqual([isPast(event({ time: null }), at(23, 59)), isPast(event({ time: null }), new Date(2026, 11, 31, 0, 1))], [false, true]));
});

describe("regular events", () => {
  const every = (unit: "day" | "week" | "month" | "year", n = 1) => ({ unit, every: n });
  it("dates: weeks, the 31st in short months, 29 February, nothing before the first", () => {
    assert.deepEqual(datesOf(event({ repeat: every("week", 2) }), "2027-01-01", "2027-02-10"), ["2027-01-13", "2027-01-27", "2027-02-10"]);
    assert.deepEqual(datesOf(event({ date: "2026-12-31", repeat: every("month") }), "2027-01-01", "2027-04-30"), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    assert.deepEqual(datesOf(event({ date: "2028-02-29", repeat: every("year") }), "2029-01-01", "2032-12-31"), ["2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
    assert.deepEqual(datesOf(event({ repeat: every("day") }), "2026-12-01", "2026-12-31"), ["2026-12-30", "2026-12-31"]);
  });
  it("never archived; today's counts until its time", () => {
    const daily = event({ repeat: every("day") });
    assert.equal(isPast(daily, new Date(2030, 0, 1)), false);
    assert.equal(nextDate(daily, new Date(2027, 0, 5, 18, 59)), "2027-01-05");
    assert.equal(nextDate(daily, new Date(2027, 0, 5, 19)), "2027-01-06");
  });
  it("once in the list, every time in the calendar", () => {
    const daily = event({ repeat: every("day") });
    const list = upcomingEvents([event({ id: "far", date: "2040-02-01" }), event({ id: "over" }), event({ ...daily, id: "daily" })], new Date(2027, 0, 5, 20));
    assert.deepEqual(list.map((b) => [b.key, b.items.map((i) => [i.key, i.date])]), [["2027-01", [["daily", "2027-01-06"]]], ["2040-02", [["far", "2040-02-01"]]]]);
    const year = occasionsOfYear([], [daily], 2027, "feb28");
    assert.deepEqual([year.length, new Set(year.map((i) => i.key)).size], [365, 365]);
  });
  it("reminders: at the event's time on the day; a daily one doesn't announce tomorrow", () => {
    const at8 = (repeat: EventItem["repeat"], reminder: EventItem["reminder"] = null) =>
      planReminders({ people: [], groups: [], events: [event({ time: "08:00", repeat, reminder })] }, defaults, { now: new Date(2027, 0, 5, 7).getTime(), today: "2027-01-05", leapDay: "feb28", limit: 3 }).map((r) => local(r.when));
    assert.deepEqual(at8(every("day")), ["2027-1-5 8:00", "2027-1-6 8:00", "2027-1-7 8:00"]);
    assert.deepEqual(at8(every("week")), ["2027-1-5 9:00", "2027-1-6 8:00", "2027-1-12 9:00"]);
    assert.deepEqual(at8(every("day"), planOf([0], "07:30")), ["2027-1-5 7:30", "2027-1-6 7:30", "2027-1-7 7:30"]);
  });
  it("offered repeats are different", () => assert.equal(new Set(REPEATS.map((r) => JSON.stringify(r))).size, REPEATS.length));
});

describe("reminders", () => {
  const now = new Date(2026, 11, 30, 12).getTime();
  const options = { now, today: "2026-12-30", leapDay: "feb28" as const, limit: 60 };
  it("weekly for four weeks, then the day", () => {
    assert.deepEqual(planMoments(planOf([28, 21, 14, 7, 0]), "2027-03-29", "09:00").map((m) => local(m.when)), ["2027-3-1 9:00", "2027-3-8 9:00", "2027-3-15 9:00", "2027-3-22 9:00", "2027-3-29 9:00"]);
  });
  it("own type wins over the group's, the group's over the default", () => {
    const groups = new Map([["g", { id: "g", name: "", icon: "", color: "", reminder: planOf([28, 7, 0]) } as Group]]);
    assert.deepEqual(personPlan(person({ groupId: "g", reminder: planOf([]) }), groups, defaults).days, []);
    assert.deepEqual(personPlan(person({ groupId: "g" }), groups, defaults).days, [28, 7, 0]);
    assert.deepEqual(personPlan(person({ groupId: "deleted" }), groups, defaults).days, [7, 1, 0]);
  });
  it("only what is ahead, in order; done birthdays are quiet until next year", () => {
    const list = planReminders({ people: [person()], groups: [], events: [] }, defaults, options);
    assert.deepEqual(list.map((r) => local(r.when)), ["2027-1-4 9:00", "2027-1-5 9:00", "2027-12-29 9:00", "2028-1-4 9:00", "2028-1-5 9:00"]);
    const done = planReminders({ people: [person({ doneYear: 2027 })], groups: [], events: [] }, defaults, options);
    assert.equal(done[0].date, "2028-01-05");
  });
  it("an event's reminders never come after it, and an hour ahead works", () => {
    assert.equal(planMoments(planOf([0]), "2027-01-05", "09:00", "08:00").length, 0);
    assert.deepEqual(planMoments(planOf([], null, true), "2027-01-05", "09:00", "00:30").map((m) => local(m.when)), ["2027-1-4 23:30"]);
    assert.equal(planMoments(planOf([], null, true), "2027-01-05", "09:00", null).length, 0);
  });
  it("ids are unique and the limit holds", () => {
    const people = Array.from({ length: 50 }, (_, i) => person({ id: String(i), reminder: planOf([28, 21, 14, 7, 3, 2, 1, 0]) }));
    const list = planReminders({ people, groups: [], events: [event()] }, defaults, options);
    assert.equal(list.length, 60);
    assert.equal(new Set(list.map((r) => r.id)).size, 60);
  });
});

it("groups: the user's order, then by name; a move renumbers only what changed", () => {
  const group = (id: string, order?: number): Group => ({ id, name: id, icon: "", color: "", reminder: null, order });
  const ids = (list: Group[]) => list.map((g) => g.id).join("");
  assert.equal(ids(sortGroups([group("c"), group("b", 1), group("a"), group("z", 0)])), "zbac");
  const sorted = [group("a"), group("b"), group("c")];
  const moved = moveGroup(sorted, 2, 0);
  assert.equal(ids(sortGroups(moved)), "cab");
  assert.deepEqual(moveGroup(sortGroups(moved), 1, 2).map((g) => [g.id, g.order]), [["b", 1], ["a", 2]]);
  assert.deepEqual(moveGroup(sorted, 1, 1), []);
});

describe("import", () => {
  it("adds only what isn't here, under new ids, and drops what the server would refuse", () => {
    let next = 0;
    const family: Group = { id: "old", name: "Family", icon: "home", color: "#42a5f5", reminder: null };
    const file = {
      groups: [family, { ...family, id: "w", name: "Work" }],
      people: [person(), person({ id: "x", name: "Іван", groupId: "old", color: "#123456" }), person({ id: "z", name: "Марія", groupId: "w" }), person({ name: "Bad", day: 31, month: 2 }), { name: 5 }],
      events: [event(), event({ title: "Gym", repeat: { unit: "week", every: 1 } }), event({ title: "Bad", date: "2026-02-30" })],
    };
    const here = { groups: [{ ...family, id: "mine", name: "family " }], people: [person({ id: "own" })], events: [event({ id: "own" })] };
    const found = planImport(file, here, () => `n${(next += 1)}`);
    assert.deepEqual(found.groups.map((g) => g.name), ["Work"]);
    assert.deepEqual(found.people.map((p) => [p.name, p.groupId, p.color]), [["Іван", "mine", "#123456"], ["Марія", found.groups[0].id, null]]);
    assert.deepEqual(found.events.map((e) => [e.title, e.repeat?.unit]), [["Gym", "week"]]);
    const again = { groups: [...here.groups, ...found.groups], people: [...here.people, ...found.people], events: [...here.events, ...found.events] };
    assert.deepEqual(planImport(file, again, () => "n"), { groups: [], people: [], events: [] });
    assert.deepEqual(planImport({ people: "x" }, here, () => "n"), { groups: [], people: [], events: [] });
  });
});
