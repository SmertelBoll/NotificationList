import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";

const base = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => config.env === "test",
  handler: (req, res) => res.status(429).json({ code: "common.tooManyRequests" }),
};

// Login and registration, per IP. The per-account lockout lives in the login controller.
export const authLimiter = rateLimit({ ...base, limit: 20 });
export const refreshLimiter = rateLimit({ ...base, limit: 120 });
export const pushTestLimiter = rateLimit({ ...base, limit: 20 });
