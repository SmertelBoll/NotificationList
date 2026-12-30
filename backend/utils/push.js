import * as webpush from "web-push";
import { config } from "../config.js";
import { PushLogModel, PushSubscriptionModel } from "../models/push.js";

const SEND_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 6;

// Replaced in tests, which must not call Google's or Apple's servers.
export const transport = {
  send: (subscription, payload, options) => webpush.sendNotification(subscription, payload, options),
};

// ok | gone (the browser dropped the subscription) | retry (the push service is busy or unreachable) | failed
export const sendPush = async (subscription, payload, now = Date.now()) => {
  const ttl = Math.floor((payload.expiresAt - now) / 1000);
  if (ttl <= 0) return "failed";
  try {
    await transport.send({ endpoint: subscription.endpoint, keys: subscription.keys }, JSON.stringify(payload), {
      // A phone that is off or offline gets it later, but never after it stopped being true.
      TTL: ttl,
      urgency: "high",
      timeout: SEND_TIMEOUT_MS,
      vapidDetails: config.vapid,
    });
    return "ok";
  } catch (error) {
    const status = error?.statusCode;
    if (status === 404 || status === 410) {
      await PushSubscriptionModel.deleteOne({ _id: subscription._id, endpoint: subscription.endpoint });
      return "gone";
    }
    if (!status || status === 429 || status >= 500) {
      console.warn("push not sent:", status ?? error?.message);
      return "retry";
    }
    console.warn("push refused:", status, String(error.body ?? "").slice(0, 200));
    return "failed";
  }
};

const retryDelay = (attempts) => 60_000 * 2 ** (attempts - 1);

const settle = async (key, outcome, attempts, now) => {
  if (outcome !== "retry" || attempts >= MAX_ATTEMPTS) return;
  await PushLogModel.updateOne({ _id: key }, { $set: { status: "retry", attempts, nextAt: new Date(now + retryDelay(attempts)) } });
};

// The log row is written before sending, and its key is unique: after a restart, or with two servers running during
// a deploy, the same reminder is never sent to the same device again.
export const sendOnce = async (subscription, payload, now) => {
  const key = `${subscription.userId}:${subscription.deviceId}:${payload.id}`;
  try {
    await PushLogModel.create({ _id: key, userId: subscription.userId, deviceId: subscription.deviceId, status: "sent", payload });
  } catch (error) {
    if (error.code === 11000) return "duplicate";
    throw error;
  }
  const outcome = await sendPush(subscription, payload, now);
  await settle(key, outcome, 1, now);
  return outcome;
};

export const resendFailed = async (now) => {
  for (;;) {
    const row = await PushLogModel.findOneAndUpdate(
      { status: "retry", nextAt: { $lte: new Date(now) } },
      { $set: { status: "sent" }, $inc: { attempts: 1 } },
      { returnDocument: "after" }
    ).lean();
    if (!row) return;
    const subscription = await PushSubscriptionModel.findOne({ userId: row.userId, deviceId: row.deviceId }).lean();
    if (!subscription) continue;
    await settle(row._id, await sendPush(subscription, row.payload, now), row.attempts, now);
  }
};
