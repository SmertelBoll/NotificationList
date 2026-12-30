import mongoose from "mongoose";
import { syncedSchema } from "./syncedSchema.js";

// The fields are checked by validations/entities.js before anything is written.
const ReminderPlanSchema = new mongoose.Schema(
  { preset: String, days: [Number], hourBefore: { type: Boolean, default: false }, time: { type: String, default: null } },
  { _id: false }
);
const reminder = { type: ReminderPlanSchema, default: null };

export const GroupModel = mongoose.model(
  "Group",
  syncedSchema({
    name: { type: String, required: true },
    icon: { type: String, required: true },
    color: { type: String, required: true },
    reminder,
    order: { type: Number, default: null },
  })
);

export const PersonModel = mongoose.model(
  "Person",
  syncedSchema({
    name: { type: String, required: true },
    day: { type: Number, required: true },
    month: { type: Number, required: true },
    year: { type: Number, default: null },
    color: { type: String, default: null },
    groupId: { type: String, default: null },
    reminder,
    note: { type: String, default: "" },
    doneYear: { type: Number, default: null },
  })
);

const RepeatSchema = new mongoose.Schema({ unit: String, every: Number }, { _id: false });

export const EventModel = mongoose.model(
  "Event",
  syncedSchema({
    title: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: String, default: null },
    repeat: { type: RepeatSchema, default: null },
    color: { type: String, required: true },
    reminder,
    note: { type: String, default: "" },
  })
);
