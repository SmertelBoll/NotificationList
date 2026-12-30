import mongoose from "mongoose";
import { config } from "../config.js";
import UserModel from "../models/user.js";
import SessionModel from "../models/session.js";
import { AppError } from "../utils/AppError.js";
import { checkPassword, hashPassword, verifyPassword } from "../utils/passwords.js";
import {
  generateRefreshToken,
  hashRefreshToken,
  safeEqual,
  sessionIdFromRefreshToken,
  signAccessToken,
} from "../utils/tokens.js";
import { lookupLocation } from "../utils/geo.js";
import { logSecurityEvent } from "../utils/securityLog.js";

const LOCK_AFTER_FAILURES = 5;
const LOCK_MINUTES = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

const checkEmailDomain = (email) => {
  const domain = email.split("@")[1];
  if (config.allowedEmailDomains.length && !config.allowedEmailDomains.includes(domain)) {
    throw new AppError(400, "auth.emailDomainNotAllowed", { allowed: config.allowedEmailDomains });
  }
};

const startSession = async (user, device, req) => {
  const sessionId = new mongoose.Types.ObjectId();
  const refreshToken = generateRefreshToken(sessionId);
  const session = await SessionModel.create({
    _id: sessionId,
    userId: user._id,
    refreshTokenHash: hashRefreshToken(refreshToken),
    ...device,
    ip: req.ip,
    location: await lookupLocation(req.ip),
    lastActiveAt: new Date(),
  });
  return { session, refreshToken };
};

const authPayload = (user, session, refreshToken) => ({
  user: user.toPublic(),
  sessionId: session._id,
  accessToken: signAccessToken(user._id, session._id),
  refreshToken,
});

const revokeSession = (sessionId, reason) =>
  SessionModel.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date(), revokeReason: reason } });

const defaultName = (email) => email.split("@")[0].slice(0, 50);

export const register = async (req, res) => {
  const { email, password, name, device } = req.valid;

  checkEmailDomain(email);
  const passwordError = checkPassword(password);
  if (passwordError) throw new AppError(400, passwordError);
  if (await UserModel.exists({ email })) throw new AppError(409, "auth.emailTaken");

  let user;
  try {
    user = await UserModel.create({ email, name: name || defaultName(email), passwordHash: await hashPassword(password) });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, "auth.emailTaken");
    throw error;
  }

  const { session, refreshToken } = await startSession(user, device, req);
  logSecurityEvent("register", { userId: user._id, sessionId: session._id, req });
  res.status(201).json(authPayload(user, session, refreshToken));
};

export const login = async (req, res) => {
  const { email, password, device } = req.valid;
  const user = await UserModel.findOne({ email });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(429, "auth.tooManyAttempts", { retryAt: user.lockedUntil });
  }

  const isValid = await verifyPassword(password, user?.passwordHash ?? null);
  if (!user || !isValid) {
    if (user) {
      user.failedLogins += 1;
      if (user.failedLogins >= LOCK_AFTER_FAILURES) {
        user.failedLogins = 0;
        user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
      }
      await user.save();
      logSecurityEvent("login_failed", { userId: user._id, req });
    }
    // Same answer for an unknown email and a wrong password.
    throw new AppError(401, "auth.invalidCredentials");
  }

  if (user.failedLogins || user.lockedUntil) {
    user.failedLogins = 0;
    user.lockedUntil = null;
    await user.save();
  }

  const { session, refreshToken } = await startSession(user, device, req);
  logSecurityEvent("login", { userId: user._id, sessionId: session._id, req });
  res.json(authPayload(user, session, refreshToken));
};

// Rotation (spec 3.2): every refresh issues a new refresh token and retires the old one. Presenting the retired one
// again means the token was copied, so the whole session ends; unless it is the very request that retired it, repeated.
export const refresh = async (req, res) => {
  const { refreshToken, requestId } = req.valid;
  const sessionId = sessionIdFromRefreshToken(refreshToken);
  if (!mongoose.isValidObjectId(sessionId)) throw new AppError(401, "session.invalid");
  const hash = hashRefreshToken(refreshToken);
  const requestHash = requestId ? hashRefreshToken(requestId) : null;

  // Of two simultaneous refreshes one rotates first; the other looks again and is then judged as a repeat.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await SessionModel.findById(sessionId);
    if (!session) throw new AppError(401, "session.invalid");
    if (session.revokedAt) throw new AppError(401, "session.revoked", { reason: session.revokeReason });

    if (!safeEqual(hash, session.refreshTokenHash)) {
      if (!session.prevRefreshTokenHash || !safeEqual(hash, session.prevRefreshTokenHash)) throw new AppError(401, "session.invalid");
      if (!requestHash || !safeEqual(requestHash, session.rotationRequestHash)) {
        await revokeSession(session._id, "reuse");
        logSecurityEvent("refresh_reuse", { userId: session.userId, sessionId: session._id, req });
        throw new AppError(401, "session.revoked", { reason: "reuse" });
      }
    }

    // Sliding window: the session ends only after refreshIdleDays without any refresh.
    if (session.lastActiveAt < new Date(Date.now() - config.refreshIdleDays * DAY_MS)) {
      await revokeSession(session._id, "expired");
      throw new AppError(401, "session.expired");
    }

    const user = await UserModel.findById(session.userId);
    if (!user) throw new AppError(401, "session.invalid");

    const nextToken = generateRefreshToken(session._id);
    const update = {
      refreshTokenHash: hashRefreshToken(nextToken),
      prevRefreshTokenHash: hash,
      rotationRequestHash: requestHash,
      lastActiveAt: new Date(),
    };
    if (req.ip !== session.ip) {
      update.ip = req.ip;
      update.location = await lookupLocation(req.ip);
    }

    // Conditional on the token that was current a moment ago.
    const rotated = await SessionModel.findOneAndUpdate(
      { _id: session._id, refreshTokenHash: session.refreshTokenHash, revokedAt: null },
      { $set: update },
      { returnDocument: "after" }
    );
    if (rotated) return res.json(authPayload(user, rotated, nextToken));
  }
  throw new AppError(401, "session.invalid");
};

// Takes the refresh token rather than the access token, so it works even when the access token has expired.
// Always 204: the answer must not reveal whether the token was valid.
export const logout = async (req, res) => {
  const { refreshToken } = req.valid;
  const sessionId = sessionIdFromRefreshToken(refreshToken);

  if (mongoose.isValidObjectId(sessionId)) {
    const session = await SessionModel.findById(sessionId);
    if (session && !session.revokedAt && safeEqual(hashRefreshToken(refreshToken), session.refreshTokenHash)) {
      await revokeSession(session._id, "logout");
      logSecurityEvent("logout", { userId: session.userId, sessionId: session._id, req });
    }
  }
  res.status(204).end();
};
