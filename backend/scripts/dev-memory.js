// Runs the API against a throwaway in-memory MongoDB: no Atlas needed, all data is gone when it stops.
//   npm run dev:memory
import * as webpush from "web-push";
import { MongoMemoryServer } from "mongodb-memory-server";

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri("notificationlist");
process.env.JWT_ACCESS_SECRET ||= "dev-access-secret";
process.env.JWT_REFRESH_SECRET ||= "dev-refresh-secret";
// The Expo web dev server, so the app can be tried in a browser.
process.env.CORS_ORIGINS ||= "http://localhost:8084";

// Web Push keys for this run only.
if (!process.env.VAPID_PRIVATE_KEY) {
  const keys = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
}

const stop = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log("in-memory MongoDB:", process.env.MONGODB_URI);
await import("../index.js");
