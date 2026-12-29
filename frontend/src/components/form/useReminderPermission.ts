import { useCallback } from "react";
import { Platform } from "react-native";
import { useI18n } from "@/i18n/I18nProvider";
import { requestNotificationPermission } from "@/notifications/notifications";
import { useToast } from "../Toast";

// After something with reminders is saved: asks the system for permission, and says so when it's refused.
export const useReminderPermission = () => {
  const toast = useToast();
  const { t } = useI18n();
  return useCallback(async () => {
    if (Platform.OS === "web") return;
    if (!(await requestNotificationPermission())) toast.show(t("reminders.off"), { kind: "error" });
  }, [toast, t]);
};
