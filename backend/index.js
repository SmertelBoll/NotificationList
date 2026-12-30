import mongoose from "mongoose";
import { assertConfig, config } from "./config.js";
import { app } from "./app.js";
import { startCleanupJob } from "./jobs/cleanup.js";
import { startReminderJob } from "./jobs/reminders.js";

assertConfig();

await mongoose.connect(config.mongoUri);
console.log("DB ok");

startCleanupJob();
startReminderJob();

app.listen(config.port, (err) => {
  if (err) {
    console.log("server error", err);
    process.exit(1);
  }
  console.log(`server ok on port ${config.port}`);
});
