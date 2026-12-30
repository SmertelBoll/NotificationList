import mongoose from "mongoose";
import { DATE_FORMATS } from "../utils/dateFormats.js";

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, default: "" },
    avatar: {
      icon: { type: String, default: "account" },
      color: { type: String, default: "#ffeb3b" },
    },
    language: { type: String, default: "en" },
    theme: { type: String, enum: ["system", "light", "dark"], default: "system" },
    settings: {
      // Off: this account's devices schedule no reminders at all.
      notifications: { type: Boolean, default: true },
      reminderTime: { type: String, default: "09:00" },
      // Reminder plans (validations/common.js) for people and events that have none of their own.
      birthdayReminder: { type: mongoose.Schema.Types.Mixed, default: () => ({ preset: "custom", days: [7, 1, 0], hourBefore: false, time: null }) },
      eventReminder: { type: mongoose.Schema.Types.Mixed, default: () => ({ preset: "custom", days: [1, 0], hourBefore: false, time: null }) },
      showAge: { type: Boolean, default: true },
      // What the calendar shows: birthdays, one-time events, regular ones.
      showBirthdays: { type: Boolean, default: true },
      showEvents: { type: Boolean, default: true },
      showRegular: { type: Boolean, default: true },
      // When a 29 February birthday is celebrated in a year without that day.
      leapDay: { type: String, enum: ["feb28", "mar1"], default: "feb28" },
      // 0 = Sunday ... 6 = Saturday
      firstDayOfWeek: { type: Number, default: 1 },
      dateFormat: { type: String, enum: DATE_FORMATS, default: "dd/mm/yyyy" },
    },
    // Change counter: every synced write takes the next value, /sync/pull returns everything above the client's
    // cursor.
    syncSeq: { type: Number, default: 0 },
    // Bumped by "delete all data": a client with an older epoch wipes its local copy and pulls from scratch.
    dataEpoch: { type: Number, default: 0 },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

// Everything the client may see. Never spread the document itself: it carries passwordHash.
UserSchema.methods.toPublic = function () {
  return {
    id: this._id,
    email: this.email,
    name: this.name,
    avatar: this.avatar,
    language: this.language,
    theme: this.theme,
    settings: this.settings,
    dataEpoch: this.dataEpoch,
    createdAt: this.createdAt,
  };
};

export default mongoose.model("User", UserSchema);
