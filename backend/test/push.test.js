import { api, login, register, startServer, stopServer } from "./helpers.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

let app;
let http;
let transport;
let runReminders;
let models;
let sent = [];
let answer;

const at = (iso) => Date.parse(iso);
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/";
const subscription = (deviceId, timeZone = "Europe/Kyiv", endpoint = ENDPOINT + deviceId) => ({
  deviceId,
  endpoint,
  keys: { p256dh: "BPx_key", auth: "auth-key" },
  timeZone,
});
const person = (patch) => ({ name: "Оля", note: "Любить чай\nсекрет", day: 10, month: 3, year: 1990, groupId: null, reminder: null, doneYear: null, ...patch });
const plan = (days, time = null, hourBefore = false) => ({ preset: "custom", days, hourBefore, time });
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

before(async () => {
  app = await startServer();
  http = api(app);
  ({ transport } = await import("../utils/push.js"));
  ({ runReminders } = await import("../jobs/reminders.js"));
  models = await import("../models/push.js");
  transport.send = async (target, payload, options) => {
    sent.push({ endpoint: target.endpoint, options, ...JSON.parse(payload) });
    if (answer) throw Object.assign(new Error("push"), { statusCode: answer });
  };
});
after(stopServer);
beforeEach(async () => {
  sent = [];
  answer = null;
  await Promise.all(Object.values(models).map((Model) => Model.deleteMany({})));
});

const newUser = async (name, records = []) => {
  const user = await register(app, `${name}@gmail.com`, name);
  const changes = records.map(([collection, n, data]) => ({ collection, id: id(n), op: "upsert", data }));
  if (changes.length) {
    const res = await http.post("/sync/push", { epoch: user.user.dataEpoch, changes }, user.accessToken);
    assert.ok(res.body.results.every((item) => item.status === "applied"), JSON.stringify(res.body));
  }
  return user;
};
// The first run only sets the mark.
const runFrom = async (from, to) => {
  await runReminders(at(from));
  await runReminders(at(to));
};

describe("reminders", () => {
  it("name the person's group, and no group that is gone", async () => {
    const user = await newUser("groups", [
      ["groups", 50, { name: "AJAX", icon: "star", color: "#42a5f5", reminder: null }],
      ["people", 51, person({ name: "Даня", groupId: id(50) })],
      ["people", 52, person({ name: "Оля" })],
      ["people", 53, person({ name: "Катя", groupId: id(59) })],
    ]);
    await http.patch("/me", { language: "uk" }, user.accessToken);
    await http.put("/push/subscription", subscription("groups"), user.accessToken);
    await runFrom("2027-03-10T06:59:00Z", "2027-03-10T07:00:10Z");
    assert.deepEqual(sent.map((item) => item.title).sort(), [
      "🎂 Даня (AJAX): сьогодні день народження!",
      "🎂 Катя: сьогодні день народження!",
      "🎂 Оля: сьогодні день народження!",
    ]);
  });

  it("come at the user's time in each device's time zone, once, also after a restart", async () => {
    const user = await newUser("time", [["people", 1, person()]]);
    await http.patch("/me", { language: "uk" }, user.accessToken);
    const other = await login(app, "time@gmail.com", "laptop");
    assert.equal((await http.put("/push/subscription", subscription("phone"), user.accessToken)).status, 204);
    await http.put("/push/subscription", subscription("laptop", "America/New_York"), other.accessToken);

    // 09:00 in Kyiv on 9 March 2027 is 07:00 UTC.
    await runFrom("2027-03-09T06:59:00Z", "2027-03-09T06:59:59Z");
    assert.equal(sent.length, 0);
    await runReminders(at("2027-03-09T07:00:10Z"));
    assert.deepEqual(sent.map((item) => item.endpoint), [`${ENDPOINT}phone`]);
    assert.match(sent[0].title, /Оля/);
    assert.match(sent[0].body, /10 березня/);
    assert.match(sent[0].body, /Любить чай$/);
    assert.equal(sent[0].url, `/person/${id(1)}`);
    // "Tomorrow" is true until midnight in Kyiv.
    assert.equal(sent[0].expiresAt, at("2027-03-09T22:00:00Z"));
    assert.equal(sent[0].options.TTL, 15 * 3600 - 10);

    // A server that lost its mark goes over the same stretch again.
    await models.JobStateModel.deleteMany({});
    await runFrom("2027-03-09T06:00:00Z", "2027-03-09T07:05:00Z");
    assert.equal(sent.length, 1);

    // 09:00 in New York: 14:00 UTC (before the clocks change there on 14 March).
    await runReminders(at("2027-03-09T12:30:00Z"));
    await runReminders(at("2027-03-09T14:00:30Z"));
    assert.deepEqual(sent.map((item) => item.endpoint), [`${ENDPOINT}phone`, `${ENDPOINT}laptop`]);
  });

  it("two servers at once send one", async () => {
    const user = await newUser("twice", [["people", 2, person()]]);
    await http.put("/push/subscription", subscription("a"), user.accessToken);
    await runReminders(at("2027-03-10T06:00:00Z"));
    await Promise.all([1, 2, 3].map(() => runReminders(at("2027-03-10T07:01:00Z"))));
    assert.equal(sent.length, 1);
  });

  it("nothing old after a long stop, and nothing past an event's start", async () => {
    const user = await newUser("old", [
      ["people", 3, person()],
      ["events", 4, { title: "Кіно", note: "", color: "#ffffff", date: "2027-03-10", time: "10:00", reminder: plan([0], "09:30", true) }],
    ]);
    await http.put("/push/subscription", subscription("a"), user.accessToken);
    // Down from 06:00 to 11:00 in Kyiv: the birthday still stands, the film has begun.
    await runFrom("2027-03-10T04:00:00Z", "2027-03-10T09:00:00Z");
    assert.deepEqual(sent.map((item) => item.url), [`/person/${id(3)}`]);
    // Down for days.
    sent = [];
    await models.PushLogModel.deleteMany({});
    await models.JobStateModel.deleteMany({});
    await runFrom("2027-03-08T00:00:00Z", "2027-03-10T20:00:00Z");
    assert.equal(sent.length, 0);
  });

  it("an hour before an event, also when the site hasn't been opened for half a year", async () => {
    const user = await newUser("hour", [["events", 5, { title: "Кіно", note: "", color: "#ffffff", date: "2027-07-10", time: "19:30", reminder: plan([], null, true) }]]);
    await http.put("/push/subscription", subscription("a"), user.accessToken);
    await runFrom("2027-07-10T15:29:00Z", "2027-07-10T15:30:00Z");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].options.TTL, 3600);
  });

  it("none when notifications are off, after signing out, or for a deleted account", async () => {
    const off = await newUser("off", [["people", 6, person()]]);
    await http.put("/push/subscription", subscription("off"), off.accessToken);
    await http.patch("/me", { settings: { notifications: false } }, off.accessToken);
    const left = await newUser("left", [["people", 7, person()]]);
    await http.put("/push/subscription", subscription("left"), left.accessToken);
    await http.post("/auth/logout", { refreshToken: left.refreshToken });
    const gone = await newUser("gone", [["people", 8, person()]]);
    await http.put("/push/subscription", subscription("gone"), gone.accessToken);
    await http.del("/me", gone.accessToken);

    await runFrom("2027-03-10T06:59:00Z", "2027-03-10T07:01:00Z");
    assert.equal(sent.length, 0);
    assert.deepEqual((await models.PushSubscriptionModel.find().lean()).map((item) => item.deviceId), ["off"]);
  });

  it("drops a dead subscription; repeats when the push service is busy", async () => {
    const user = await newUser("dead", [["people", 9, person()]]);
    await http.put("/push/subscription", subscription("a"), user.accessToken);
    answer = 503;
    await runFrom("2027-03-10T06:59:00Z", "2027-03-10T07:00:00Z");
    assert.equal(sent.length, 1);
    answer = null;
    await runReminders(at("2027-03-10T07:01:00Z"));
    await runReminders(at("2027-03-10T07:02:00Z"));
    await runReminders(at("2027-03-10T07:30:00Z"));
    assert.equal(sent.length, 2);

    answer = 410;
    assert.equal((await http.post("/push/test", { deviceId: "a" }, user.accessToken)).body.code, "push.notSubscribed");
    assert.equal(await models.PushSubscriptionModel.countDocuments(), 0);
  });
});

describe("subscriptions", () => {
  it("one per device; a browser under another account moves to it", async () => {
    const first = await newUser("one");
    const second = await newUser("two");
    await http.put("/push/subscription", subscription("a"), first.accessToken);
    await http.put("/push/subscription", subscription("a", "Asia/Tokyo", `${ENDPOINT}new`), first.accessToken);
    await http.put("/push/subscription", subscription("a", "Asia/Tokyo", `${ENDPOINT}new`), second.accessToken);
    const rows = await models.PushSubscriptionModel.find().lean();
    assert.deepEqual(rows.map((row) => [String(row.userId), row.endpoint]), [[String(second.user.id), `${ENDPOINT}new`]]);

    assert.equal((await http.post("/push/test", { deviceId: "a" }, first.accessToken)).status, 404);
    assert.equal((await http.post("/push/test", { deviceId: "a" }, second.accessToken)).status, 204);
    assert.equal(sent.length, 1);
    await http.del("/push/subscription/a", second.accessToken);
    assert.equal(await models.PushSubscriptionModel.countDocuments(), 0);
  });

  it("takes only real push services and time zones, only when signed in", async () => {
    const user = await newUser("strict");
    for (const endpoint of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://evil.com/?fcm.googleapis.com", "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com:8080/x"]) {
      assert.equal((await http.put("/push/subscription", subscription("a", "Europe/Kyiv", endpoint), user.accessToken)).status, 400, endpoint);
    }
    assert.equal((await http.put("/push/subscription", subscription("a", "Mars/Olympus"), user.accessToken)).status, 400);
    assert.equal((await http.get("/push/key")).status, 401);
    const key = await http.get("/push/key", user.accessToken);
    assert.deepEqual(key.body, { publicKey: process.env.VAPID_PUBLIC_KEY });
  });

  it("the site's address is let in, others are not", async () => {
    const { default: request } = await import("supertest");
    const from = (origin) => request(app).options("/api/v1/me").set("Origin", origin).set("Access-Control-Request-Method", "PATCH");
    assert.equal((await from("https://site.netlify.app")).headers["access-control-allow-origin"], "https://site.netlify.app");
    assert.equal((await from("https://evil.com")).headers["access-control-allow-origin"], undefined);
  });
});

it("every language has the texts", () => {
  const texts = JSON.parse(fs.readFileSync(new URL("../i18n/push.json", import.meta.url)));
  assert.equal(Object.keys(texts).length, 8);
  for (const dictionary of Object.values(texts)) assert.ok(dictionary["notify.personToday"] && dictionary["settings.testBody"]);
});

describe("regular events", () => {
  it("are kept, and remind every time at their time", async () => {
    const event = { title: "Ліки", date: "2027-03-01", time: "08:00", repeat: { unit: "day", every: 1 }, color: "#42a5f5", reminder: null, note: "" };
    const user = await newUser("regular", [["events", 40, event]]);
    const { body } = await http.get("/sync/pull?since=0", user.accessToken);
    assert.match(JSON.stringify(body), /"repeat":\{"unit":"day","every":1\}/);
    await http.put("/push/subscription", subscription("phone"), user.accessToken);
    // 08:00 in Kyiv is 06:00 UTC.
    await runFrom("2027-03-09T05:59:00Z", "2027-03-09T06:00:10Z");
    await runReminders(at("2027-03-10T05:59:50Z"));
    await runReminders(at("2027-03-10T06:00:10Z"));
    assert.equal(sent.length, 2);
    assert.notEqual(sent[0].id, sent[1].id);
    assert.match(sent[0].title, /Ліки/);
    // Still true after the start, until midnight.
    assert.equal(sent[0].expiresAt, at("2027-03-09T22:00:00Z"));
  });
  it("refuse a repeat that isn't one", async () => {
    const user = await newUser("badrepeat");
    const data = { title: "x", date: "2027-03-01", color: "#42a5f5", repeat: { unit: "hour", every: 0 } };
    const { body } = await http.post("/sync/push", { epoch: user.user.dataEpoch, changes: [{ collection: "events", id: id(41), op: "upsert", data }] }, user.accessToken);
    assert.notEqual(body.results?.[0]?.status, "applied");
  });
});

describe("VAPID keys", () => {
  const load = (env) =>
    execFileSync(process.execPath, ["--input-type=module", "-e", 'const { config } = await import("./config.js"); console.log(JSON.stringify(config.vapid))'], {
      cwd: new URL("..", import.meta.url),
      env: { ...process.env, ...env },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  it("are cleaned of what gets pasted along", () => {
    const vapid = JSON.parse(load({ VAPID_PUBLIC_KEY: ` "${publicKey}" `, VAPID_PRIVATE_KEY: `VAPID_PRIVATE_KEY=${privateKey}\n` }));
    assert.deepEqual([vapid.publicKey, vapid.privateKey], [publicKey, privateKey]);
  });
  it("that are not a pair turn web push off instead of failing on every send", () => {
    assert.equal(load({ VAPID_PRIVATE_KEY: "c29tZXRoaW5nIGVsc2U" }), "null");
    assert.equal(load({ VAPID_PRIVATE_KEY: Buffer.alloc(32, 7).toString("base64url") }), "null");
  });
});
