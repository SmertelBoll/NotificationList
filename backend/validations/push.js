import { z } from "zod";
import { isTimeZone } from "../utils/timeZone.js";

// The server sends requests to the endpoint it is given, so only the browsers' own push services are accepted.
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "jmt17.google.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  ".push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com",
];

const isPushEndpoint = (value) => {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username } = new URL(value);
  return protocol === "https:" && !port && !username && PUSH_HOSTS.some((host) => (host.startsWith(".") ? hostname.endsWith(host) : hostname === host));
};

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const subscribeSchema = z.object({
  deviceId: z.string().trim().min(1).max(100),
  endpoint: z.string().max(2000).refine(isPushEndpoint, "not a push service"),
  keys: z.object({ p256dh: base64url.max(200), auth: base64url.max(100) }),
  timeZone: z.string().max(64).refine(isTimeZone, "unknown time zone"),
});

export const testPushSchema = z.object({ deviceId: z.string().trim().min(1).max(100) });
