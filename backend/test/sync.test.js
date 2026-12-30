import { api, register, startServer, stopServer } from "./helpers.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

let app;
let http;
let anna;
let bob;

const plan = { preset: "custom", days: [3, 0], hourBefore: false, time: null };
const person = (overrides = {}) => ({ name: "Olena", day: 5, month: 6, year: 1990, groupId: null, reminder: null, note: "", ...overrides });
const group = (overrides = {}) => ({ name: "Family", icon: "heart", color: "#ef5350", reminder: plan, ...overrides });
const event = (overrides = {}) => ({ title: "Concert", date: "2027-03-01", time: "19:00", color: "#42a5f5", ...overrides });
const up = (collection, id, data) => ({ collection, id, op: "upsert", data });

const push = (user, changes, epoch = 0) => http.post("/sync/push", { epoch, changes }, user.accessToken);
const pull = (user, since = 0, extra = "") => http.get(`/sync/pull?since=${since}${extra}`, user.accessToken);

before(async () => {
  app = await startServer();
  http = api(app);
  anna = await register(app, "anna@gmail.com");
  bob = await register(app, "bob@gmail.com");
});
after(stopServer);

describe("push and pull", () => {
  it("applies a batch and returns it from the cursor", async () => {
    const res = await push(anna, [up("groups", "g1", group({ order: 2 })), up("people", "p1", person({ groupId: "g1", color: "#ef5350", reminder: plan })), up("events", "e1", event())]);
    assert.deepEqual(res.body.results.map((r) => r.status), ["applied", "applied", "applied"]);
    const { body } = await pull(anna);
    assert.deepEqual(body.changes.map((c) => c.id), ["g1", "p1", "e1"]);
    assert.equal(body.changes[0].data.order, 2);
    assert.deepEqual(body.changes[1].data.reminder, plan);
    assert.equal(body.changes[1].data.color, "#ef5350");
    assert.equal(body.changes[1].data.userId, undefined);
    assert.equal((await pull(anna, body.cursor)).body.changes.length, 0);
  });

  it("pages, is idempotent, and never resurrects a deleted record", async () => {
    const batch = [up("people", "p2", person())];
    await push(anna, batch);
    await push(anna, batch);
    assert.equal((await http.get("/people", anna.accessToken)).body.items.length, 2);
    const page = await pull(anna, 0, "&limit=2");
    assert.equal(page.body.changes.length, 2);
    assert.equal(page.body.hasMore, true);

    await push(anna, [{ collection: "people", id: "p2", op: "delete" }]);
    const all = await pull(anna);
    assert.equal(all.body.changes.at(-1).deleted, true);
    assert.equal((await push(anna, batch)).body.results[0].code, "sync.deleted");
  });

  it("checks dates: 29 February without a year or in a leap year only", async () => {
    const res = await push(anna, [
      up("people", "f1", person({ day: 29, month: 2, year: null })),
      up("people", "f2", person({ day: 29, month: 2, year: 2000 })),
      up("people", "f3", person({ day: 29, month: 2, year: 1999 })),
      up("people", "f4", person({ day: 31, month: 4, year: null })),
      up("events", "f5", event({ date: "2027-02-30" })),
    ]);
    assert.deepEqual(res.body.results.map((r) => r.status), ["applied", "applied", "rejected", "rejected", "rejected"]);
  });

  it("keeps users apart", async () => {
    assert.equal((await push(bob, [up("people", "p1", person({ name: "Hijacked" }))])).body.results[0].code, "sync.forbidden");
    assert.equal((await http.get("/people/p1", bob.accessToken)).status, 404);
  });
});

describe("settings", () => {
  it("merges settings key by key", async () => {
    const { body } = await http.patch("/me", { settings: { reminderTime: "08:30", birthdayReminder: plan } }, anna.accessToken);
    assert.equal(body.user.settings.reminderTime, "08:30");
    assert.deepEqual(body.user.settings.birthdayReminder, plan);
    assert.equal(body.user.settings.showAge, true);
    assert.equal((await http.patch("/me", { settings: { reminderTime: "25:00" } }, anna.accessToken)).status, 400);
  });
});

describe("backup and deletion", () => {
  it("restores into another account with new ids, keeping people in their groups", async () => {
    const collections = { groups: [{ id: "g1", ...group() }], people: [{ id: "p1", ...person({ groupId: "g1" }) }, { id: "x", ...person({ groupId: "gone" }) }], events: [] };
    const res = await http.post("/data/restore", { schemaVersion: 1, collections, settings: { showAge: false } }, bob.accessToken);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.dataEpoch, 1);
    assert.equal(res.body.user.settings.showAge, false);
    const groups = (await http.get("/groups", bob.accessToken)).body.items;
    const people = (await http.get("/people", bob.accessToken)).body.items;
    assert.notEqual(groups[0].id, "g1");
    assert.equal(people.find((p) => p.id !== "x").groupId, groups[0].id);
    assert.equal(people.find((p) => p.id === "x").groupId, null);
    assert.equal((await http.get("/people/p1", anna.accessToken)).body.item.name, "Olena");
  });

  it("changes nothing when one record is bad", async () => {
    const res = await http.post("/data/restore", { schemaVersion: 1, collections: { people: [{ id: "z", ...person({ month: 13 }) }] } }, bob.accessToken);
    assert.equal(res.body.code, "backup.invalid");
    assert.equal((await http.get("/people", bob.accessToken)).body.items.length, 2);
  });

  it("deletes all data and tells other devices to start over", async () => {
    const res = await http.del("/data/all", bob.accessToken);
    assert.equal(res.body.user.dataEpoch, 2);
    assert.equal((await pull(bob, 0, "&epoch=1")).body.reset, true);
    assert.equal((await push(bob, [up("people", "n", person())], 1)).body.code, "sync.reset");
    assert.equal((await http.del("/me", bob.accessToken)).status, 204);
    assert.equal((await http.get("/me", bob.accessToken)).status, 404);
  });
});
