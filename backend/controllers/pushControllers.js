import { config } from "../config.js";
import { PushSubscriptionModel } from "../models/push.js";
import SessionModel from "../models/session.js";
import UserModel from "../models/user.js";
import { AppError } from "../utils/AppError.js";
import { sendPush } from "../utils/push.js";
import { testPayload } from "../utils/pushText.js";

const MAX_DEVICES = 20;

const requireVapid = () => {
  if (!config.vapid) throw new AppError(503, "push.unavailable");
};

// The public half: the browser needs it to subscribe.
export const getPushKey = async (req, res) => {
  requireVapid();
  res.json({ publicKey: config.vapid.publicKey });
};

// Called when the user turns notifications on, and again on every start of the site: the time zone, the session or the
// browser's endpoint may have changed.
export const saveSubscription = async (req, res) => {
  requireVapid();
  const { userId, sessionId } = req;
  if (!(await SessionModel.exists({ _id: sessionId, userId, revokedAt: null }))) throw new AppError(401, "session.revoked");
  const { deviceId, endpoint, keys, timeZone } = req.valid;
  // The same browser under another account, or a new endpoint of this device.
  await PushSubscriptionModel.deleteMany({
    $or: [
      { endpoint, $nor: [{ userId, deviceId }] },
      { userId, deviceId, endpoint: { $ne: endpoint } },
    ],
  });
  await PushSubscriptionModel.updateOne({ userId, deviceId }, { $set: { sessionId, endpoint, keys, timeZone } }, { upsert: true });
  const extra = await PushSubscriptionModel.find({ userId }).sort({ updatedAt: -1 }).skip(MAX_DEVICES).select("_id").lean();
  if (extra.length) await PushSubscriptionModel.deleteMany({ _id: { $in: extra.map((item) => item._id) } });
  res.status(204).end();
};

export const deleteSubscription = async (req, res) => {
  await PushSubscriptionModel.deleteOne({ userId: req.userId, deviceId: req.params.deviceId });
  res.status(204).end();
};

export const sendTest = async (req, res) => {
  requireVapid();
  const subscription = await PushSubscriptionModel.findOne({ userId: req.userId, deviceId: req.valid.deviceId }).lean();
  if (!subscription) throw new AppError(404, "push.notSubscribed");
  const user = await UserModel.findById(req.userId).select("language").lean();
  const outcome = await sendPush(subscription, testPayload(user?.language ?? "en"));
  if (outcome === "gone") throw new AppError(404, "push.notSubscribed");
  if (outcome !== "ok") throw new AppError(502, "push.failed");
  res.status(204).end();
};
