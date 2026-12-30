import { useCallback, useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { disablePush, enablePush, getPushState, PushRefusedError, sendTestPush, type PushState } from "@/notifications/push";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { AppText } from "../AppText";
import { Button } from "../Button";
import { useToast } from "../Toast";
import { ToggleRow } from "../ToggleRow";

const EXPLAINED = { unsupported: "push.unsupported", needsInstall: "push.iphone", blocked: "push.blocked" } as const;

// Reminders in this browser: on or off, and a test one. The browser asks for permission only when the switch is pressed.
export function DeviceNotifications() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState<"switch" | "test" | null>(null);

  // Stays on the screen: what to try, and the browser's own words.
  const [problem, setProblem] = useState<string | null>(null);

  const check = useCallback(() => {
    getPushState(userId).then(setState).catch(() => setState("unsupported"));
  }, [userId]);
  // Again on return: the permission may have been changed in the browser's settings.
  useEffect(() => {
    check();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") check();
    });
    return () => subscription.remove();
  }, [check]);

  const run = async (what: "switch" | "test", work: () => Promise<unknown>) => {
    setBusy(what);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      console.warn("push:", error);
      if (error instanceof PushRefusedError) setProblem(t("push.refused", { reason: error.message }));
      else if (error instanceof ApiError) toast.show(t(error.code), { kind: "error" });
      else setProblem(`${t("push.failed")} (${error instanceof Error ? `${error.name}: ${error.message}` : String(error)})`);
    } finally {
      setBusy(null);
      check();
    }
  };

  if (!state) return null;
  if (state in EXPLAINED) {
    return (
      <AppText color={state === "blocked" ? colors.danger : undefined} secondary={state !== "blocked"}>
        {t(EXPLAINED[state as keyof typeof EXPLAINED])}
      </AppText>
    );
  }
  const on = state === "on";
  return (
    <View style={{ gap: spacing.sm }}>
      <ToggleRow
        label={t("push.device")}
        // Moves at once; goes back if it didn't work out.
        value={busy === "switch" ? !on : on}
        onChange={(value) => {
          if (!busy) run("switch", async () => (value ? setState(await enablePush(userId)) : disablePush()));
        }}
      />
      {problem && (
        <AppText variant="caption" color={colors.danger} selectable>
          {problem}
        </AppText>
      )}
      <AppText variant="caption" secondary>
        {t("push.deviceHint")}
      </AppText>
      {on && (
        <Button
          title={t("settings.test")}
          icon="bell-ring-outline"
          variant="secondary"
          loading={busy === "test"}
          onPress={() => run("test", () => sendTestPush(userId).then(() => toast.show(t("push.testSent"))))}
        />
      )}
    </View>
  );
}
