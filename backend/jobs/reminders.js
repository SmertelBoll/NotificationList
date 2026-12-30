import { config } from "../config.js";
import { EventModel, GroupModel, PersonModel } from "../models/entities.js";
import { JobStateModel, PushSubscriptionModel } from "../models/push.js";
import SessionModel from "../models/session.js";
import UserModel from "../models/user.js";
import { resendFailed, sendOnce } from "../utils/push.js";
import { reminderPayload } from "../utils/pushText.js";
import { dueReminders } from "../utils/reminders.js";

const EVERY_MS = 60_000;
// After the server was down: reminders missed for longer than this are skipped.
const CATCH_UP_MS = 6 * 60 * 60 * 1000;
const JOB = "reminders";

// Subscriptions whose session was ended (signed out here or from another device) go. A session that merely ran out,
// because the site wasn't opened for months, doesn't count: reminders are there for exactly that user. Returns the
// rest, by user.
const activeSubscriptions = async () => {
  const subscriptions = await PushSubscriptionModel.find().lean();
  const ended = await SessionModel.find({
    _id: { $in: subscriptions.map((item) => item.sessionId) },
    revokedAt: { $ne: null },
    revokeReason: { $ne: "expired" },
  })
    .select("_id")
    .lean();
  const endedIds = new Set(ended.map((session) => String(session._id)));
  const isEnded = (item) => endedIds.has(String(item.sessionId));
  if (ended.length) await PushSubscriptionModel.deleteMany({ _id: { $in: subscriptions.filter(isEnded).map((item) => item._id) } });
  return Map.groupBy(
    subscriptions.filter((item) => !isEnded(item)),
    (item) => String(item.userId)
  );
};

const remindUser = async (userId, subscriptions, from, to) => {
  const user = await UserModel.findById(userId);
  if (!user?.settings.notifications) return;
  const [people, groups, events] = await Promise.all([PersonModel, GroupModel, EventModel].map((Model) => Model.find({ userId, deletedAt: null }).lean()));
  for (const subscription of subscriptions) {
    for (const reminder of dueReminders({ people, groups, events }, user.settings, { from, to, timeZone: subscription.timeZone })) {
      if (reminder.expiresAt <= to) continue;
      await sendOnce(subscription, reminderPayload(reminder, { language: user.language, showAge: user.settings.showAge }), to);
    }
  }
};

// Everything that came due since the last run. Only then: a person added today at noon gets no reminder for nine in
// the morning. The mark moves on after the sending, so a crash repeats the stretch, and the log stops the doubles.
export const runReminders = async (now = Date.now()) => {
  const state = await JobStateModel.findById(JOB).lean();
  const from = Math.max(state?.handledTo?.getTime() ?? now, now - CATCH_UP_MS);
  if (from < now) {
    for (const [userId, subscriptions] of await activeSubscriptions()) {
      try {
        await remindUser(userId, subscriptions, from, now);
      } catch (error) {
        console.error("reminders of a user failed:", error);
      }
    }
  }
  await JobStateModel.updateOne({ _id: JOB }, { $max: { handledTo: new Date(now) } }, { upsert: true });
  await resendFailed(now);
};

export const startReminderJob = () => {
  if (!config.vapid) {
    console.log("web push is off: no working VAPID keys");
    return;
  }
  // Right after the start of every minute; one run at a time.
  const loop = async () => {
    await runReminders().catch((error) => console.error("reminder job error:", error));
    setTimeout(loop, EVERY_MS - (Date.now() % EVERY_MS) + 500).unref();
  };
  loop();
};
