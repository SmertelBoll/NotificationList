import { useCallback } from "react";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { getPushState } from "@/notifications/push";
import { storage } from "@/storage/storage";
import { useToast } from "../Toast";

const TOLD_KEY = "push.told";

// After something with reminders is saved. The browser's own question must follow a press on a clear button, so this only
// says, once, where to turn reminders on.
export const useReminderPermission = () => {
  const toast = useToast();
  const { t } = useI18n();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  return useCallback(async () => {
    const state = await getPushState(userId);
    if ((state !== "off" && state !== "needsInstall") || (await storage.get(TOLD_KEY)) === userId) return;
    await storage.set(TOLD_KEY, userId);
    toast.show(t("push.offHere"), { action: { label: t("push.turnOn"), onPress: () => router.push("/profile") }, sticky: true });
  }, [toast, t, userId]);
};
