import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

// One browser that asked for notifications. Signing out, on this device or from another one, ends it.
const PushSubscriptionSchema = new mongoose.Schema(
  {
    userId: { type: ObjectId, ref: "User", required: true },
    sessionId: { type: ObjectId, ref: "Session", required: true },
    deviceId: { type: String, required: true },
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    // Reminders come at the user's time where this device is.
    timeZone: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);
PushSubscriptionSchema.index({ userId: 1, deviceId: 1 }, { unique: true });

// What was sent to whom; the unique _id is what keeps a reminder from coming twice.
const PushLogSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    userId: { type: ObjectId, index: true },
    deviceId: String,
    status: { type: String, enum: ["sent", "retry"], required: true },
    attempts: { type: Number, default: 1 },
    nextAt: { type: Date, default: null },
    payload: { type: Object },
    createdAt: { type: Date, default: Date.now, expires: 10 * 24 * 60 * 60 },
  },
  { versionKey: false }
);
PushLogSchema.index({ status: 1, nextAt: 1 });

// Up to which moment reminders have been handled, so a restart goes on from there.
const JobStateSchema = new mongoose.Schema({ _id: String, handledTo: Date }, { versionKey: false });

export const PushSubscriptionModel = mongoose.model("PushSubscription", PushSubscriptionSchema);
export const PushLogModel = mongoose.model("PushLog", PushLogSchema);
export const JobStateModel = mongoose.model("JobState", JobStateSchema);
