import express from "express";
import { checkAuth } from "./middleware/checkAuth.js";
import { validate } from "./middleware/validate.js";
import { authLimiter, pushTestLimiter, refreshLimiter } from "./middleware/rateLimits.js";
import { changePasswordSchema, loginSchema, refreshSchema, registerSchema } from "./validations/auth.js";
import { renameSessionSchema, updateMeSchema } from "./validations/me.js";
import { pullSchema, pushSchema } from "./validations/entities.js";
import { login, logout, refresh, register } from "./controllers/authControllers.js";
import { getSessions, renameSession, revokeOtherSessions, revokeSession } from "./controllers/sessionControllers.js";
import { changePassword, deleteAllData, deleteMe, getMe, restoreData, updateMe } from "./controllers/meControllers.js";
import { deleteSubscription, getPushKey, saveSubscription, sendTest } from "./controllers/pushControllers.js";
import { subscribeSchema, testPushSchema } from "./validations/push.js";
import { deleteEntity, getEntity, listEntities, pull, push, putEntity } from "./controllers/syncControllers.js";

// Everything is mounted under /api/v1. All routes except auth need an access token.
const router = express.Router();

router.post("/auth/register", authLimiter, validate(registerSchema), register);
router.post("/auth/login", authLimiter, validate(loginSchema), login);
router.post("/auth/refresh", refreshLimiter, validate(refreshSchema), refresh);
router.post("/auth/logout", refreshLimiter, validate(refreshSchema), logout);

router.use(checkAuth);

router.get("/sessions", getSessions);
router.delete("/sessions/others", revokeOtherSessions);
router.delete("/sessions/:id", revokeSession);
router.patch("/sessions/:id", validate(renameSessionSchema), renameSession);

router.get("/me", getMe);
router.patch("/me", validate(updateMeSchema), updateMe);
router.delete("/me", deleteMe);
router.post("/me/password", authLimiter, validate(changePasswordSchema), changePassword);

router.post("/sync/push", validate(pushSchema), push);
router.get("/sync/pull", validate(pullSchema, "query"), pull);

router.delete("/data/all", deleteAllData);
router.post("/data/restore", restoreData);

router.get("/push/key", getPushKey);
router.put("/push/subscription", validate(subscribeSchema), saveSubscription);
router.delete("/push/subscription/:deviceId", deleteSubscription);
router.post("/push/test", pushTestLimiter, validate(testPushSchema), sendTest);

// groups, people, events. Last: ":collection" matches anything.
router.get("/:collection", listEntities);
router.get("/:collection/:id", getEntity);
router.put("/:collection/:id", putEntity);
router.delete("/:collection/:id", deleteEntity);

export default router;
