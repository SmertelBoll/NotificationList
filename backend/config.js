import crypto from "crypto";
import dns from "dns";
import * as dotenv from "dotenv";
dotenv.config({ quiet: true });

const list = (value) =>
  (value || "")
    .split(",")
    // A browser's Origin has no slash at the end; an address copied from the address bar does.
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter(Boolean);

// Local development only: some Windows setups (a local DNS proxy at 127.0.0.1) answer normal lookups but not the SRV
// query a mongodb+srv:// address needs, and the connection fails with "querySrv ECONNREFUSED".
const dnsServers = list(process.env.DNS_SERVERS);
if (dnsServers.length) dns.setServers(dnsServers);

const corsOrigins = list(process.env.CORS_ORIGINS);

// Web Push. The contact address push services want is the site itself (or VAPID_SUBJECT): no personal email needed.
// As pasted into a dashboard: with spaces, quotes or the name in front.
const pastedKey = (name) => (process.env[name] ?? "").trim().replace(new RegExp(`^${name}\\s*=\\s*`), "").replace(/^["']|["']$/g, "").replace(/=+$/, "");

// The keys must be a pair; a wrong one would only show up as notifications that never arrive.
const vapidProblem = (publicKey, privateKey) => {
  const secret = Buffer.from(privateKey, "base64url");
  if (secret.length !== 32) return `VAPID_PRIVATE_KEY is not a key (${privateKey.length} characters, 43 expected)`;
  const pair = crypto.createECDH("prime256v1");
  try {
    pair.setPrivateKey(secret);
  } catch {
    return "VAPID_PRIVATE_KEY is not a valid key";
  }
  return pair.getPublicKey("base64url") === publicKey ? null : "VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not a pair";
};

const vapid = (() => {
  const publicKey = pastedKey("VAPID_PUBLIC_KEY");
  const privateKey = pastedKey("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) return null;
  const problem = vapidProblem(publicKey, privateKey);
  if (problem) {
    console.error("web push is off:", problem);
    return null;
  }
  const site = corsOrigins.find((origin) => origin.startsWith("https://"));
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT || site || "mailto:admin@example.com" };
})();

export const config = {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 4447,
  mongoUri: process.env.MONGODB_URI,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  // HMAC key for refresh-token hashes: a leaked database alone is not enough to forge a token.
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTtl: process.env.ACCESS_TTL || "15m",
  refreshIdleDays: Number(process.env.REFRESH_IDLE_DAYS) || 180,
  // Empty or unset means any domain (spec 3.1 / Q1); e.g. "gmail.com" restricts registration to that domain.
  allowedEmailDomains: list(process.env.ALLOWED_EMAIL_DOMAINS).map((d) => d.toLowerCase()),
  corsOrigins,
  // null: notifications to browsers are off.
  vapid,
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
  // Optional: without a token the sessions list has no city/country.
  ipinfoToken: process.env.IPINFO_TOKEN || "",
};

const REQUIRED = ["MONGODB_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];

export const assertConfig = () => {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing env variables: ${missing.join(", ")}`);
  }
};
