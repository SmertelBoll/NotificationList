import { useEffect, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { useI18n } from "@/i18n/I18nProvider";
import { notificationsAllowed, requestNotificationPermission, sendTestNotification } from "@/notifications/notifications";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { AppText } from "../AppText";
import { Button } from "../Button";

// Whether this phone shows the reminders, and a test one. The browser has its own (DeviceNotifications.web.tsx).
export function DeviceNotifications() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [blocked, setBlocked] = useState(false);

  // Looked at again when the user comes back from the system settings.
  useEffect(() => {
    const check = () => {
      notificationsAllowed().then((allowed) => setBlocked(!allowed)).catch(() => {});
    };
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, []);

  const allow = async () => {
    if (await requestNotificationPermission()) setBlocked(false);
    else Linking.openSettings();
  };

  if (!blocked) return <Button title={t("settings.test")} icon="bell-ring-outline" variant="secondary" onPress={() => sendTestNotification("NotificationList", t("settings.testBody"))} />;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText color={colors.danger}>{t("reminders.off")}</AppText>
      <Button title={t("reminders.allow")} icon="bell-ring-outline" onPress={allow} />
    </View>
  );
}
