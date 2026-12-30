import UserModel from "../models/user.js";
import SessionModel from "../models/session.js";
import { SecurityEventModel } from "../models/misc.js";
import { PushLogModel, PushSubscriptionModel } from "../models/push.js";
import { SYNCED_MODELS } from "./syncEngine.js";
import { withUserLock } from "./userLock.js";

// "Delete all data" (keepAccount) and "delete account" (spec 13.4, screen 12). Records are removed for real, not
// soft-deleted; other devices learn about it through dataEpoch and wipe their local copy.
export const deleteUserData = (userId, { keepAccount }) =>
  withUserLock(userId, async () => {
    await Promise.all(Object.values(SYNCED_MODELS).map((Model) => Model.deleteMany({ userId })));

    if (keepAccount) {
      await UserModel.updateOne({ _id: userId }, { $inc: { dataEpoch: 1 } });
      return;
    }

    await Promise.all([
      SessionModel.deleteMany({ userId }),
      SecurityEventModel.deleteMany({ userId }),
      PushSubscriptionModel.deleteMany({ userId }),
      PushLogModel.deleteMany({ userId }),
      UserModel.deleteOne({ _id: userId }),
    ]);
  });
