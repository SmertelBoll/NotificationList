import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const ONE_YEAR_S = 365 * 24 * 60 * 60;

// Login, logout, revocation, data deletion (spec 3.4). Kept for a year.
const SecurityEventSchema = new mongoose.Schema(
  {
    userId: { type: ObjectId, ref: "User", index: true },
    type: { type: String, required: true },
    sessionId: { type: ObjectId, default: null },
    ip: { type: String, default: "" },
    meta: { type: Object, default: undefined },
    createdAt: { type: Date, default: Date.now, expires: ONE_YEAR_S },
  },
  { versionKey: false }
);

export const SecurityEventModel = mongoose.model("SecurityEvent", SecurityEventSchema);
