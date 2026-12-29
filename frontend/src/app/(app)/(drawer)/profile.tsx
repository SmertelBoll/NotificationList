import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import { router } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { ApiError } from "@/api/client";
import type { UserPatch, UserSettings } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { LANGUAGE_OPTIONS } from "@/i18n/languages";
import { notificationsAllowed, requestNotificationPermission, sendTestNotification } from "@/notifications/notifications";
import { DEFAULT_SETTINGS, useSettings } from "@/data/look";
import { AVATAR_ICON_SECTIONS } from "@/constants/appearance";
import { useTheme, type ThemeMode } from "@/theme/ThemeProvider";
import { DATE_FORMATS, formatNumericDate, todayLocal, toDateFormat } from "@/utils/dates";
import { dateFormatter } from "@/utils/intl";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { useDialog } from "@/components/AppDialog";
import { ColorPicker } from "@/components/ColorPicker";
import { IconPicker } from "@/components/IconPicker";
import { TextField } from "@/components/TextField";
import { TimeField, isValidTime } from "@/components/TimeField";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { SelectField } from "@/components/SelectField";
import { ToggleRow } from "@/components/ToggleRow";
import { ReminderField } from "@/components/form/ReminderField";
import { DataSection } from "@/components/settings/DataSection";
import { ChoiceField } from "@/components/settings/PickerFields";
import { SettingsCard, SettingsLink } from "@/components/settings/SettingsCard";
import { useToast } from "@/components/Toast";
import { withSkeleton } from "@/components/withSkeleton";

const DELETE_COUNTDOWN_S = 10;

const THEMES: ThemeMode[] = ["system", "light", "dark"];
// Monday first, as in the calendar.
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label">{label}</AppText>
      {children}
    </View>
  );
}

// Whether the phone lets the app notify; looked at again when the user comes back from the system settings.
const useNotificationsBlocked = () => {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const check = () => {
      notificationsAllowed().then((allowed) => setBlocked(!allowed)).catch(() => {});
    };
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, []);
  return { blocked, setBlocked };
};

// Who the user is (icon, name; the email can't be changed) and every setting of the app. Settings save at once and
// wait for the connection when offline; the name and icon save with the button.
function ProfileScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const dialog = useDialog();
  const toast = useToast();
  const { user, signOut, deleteAccount, updateMe } = useAuth();
  const bottomSpace = useBottomSpace();
  const settings = useSettings();
  const { blocked, setBlocked } = useNotificationsBlocked();
  const [editing, setEditing] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<{ name: string; icon: string; color: string } | null>(null);

  const dateFormatOptions = useMemo(() => {
    const today = todayLocal();
    return DATE_FORMATS.map((format) => ({ value: format, label: `${format.toUpperCase()}  (${formatNumericDate(today, format)})` }));
  }, []);
  // 2023-01-01 was a Sunday.
  const weekdayOptions = useMemo(
    () => WEEKDAYS.map((day) => ({ value: String(day), label: dateFormatter(lang, { weekday: "long" }).format(new Date(2023, 0, 1 + day, 12)) })),
    [lang]
  );

  if (!user) return null;

  const save = (patch: UserPatch) =>
    updateMe(patch).catch((error) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" }));
  const setSetting = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => save({ settings: { [key]: value } });

  // Saved as soon as it's a whole time; anything else goes back to the saved one when the field is left.
  const changeTime = (text: string) => {
    setTime(text);
    if (isValidTime(text)) setSetting("reminderTime", text);
  };

  const allow = async () => {
    if (await requestNotificationPermission()) setBlocked(false);
    else Linking.openSettings();
  };

  const resetAll = async () => {
    const ok = await dialog.confirm({ title: t("settings.resetTitle"), message: t("settings.resetMessage"), confirmText: t("settings.reset"), destructive: true });
    if (!ok) return;
    setTime(null);
    await save({ theme: "system", settings: DEFAULT_SETTINGS });
    toast.show(t("settings.resetDone"));
  };

  const values = draft ?? { name: user.name, icon: user.avatar.icon, color: user.avatar.color };
  const set = (patch: Partial<typeof values>) => setDraft({ ...values, ...patch });
  const changed = values.name.trim() !== user.name || values.icon !== user.avatar.icon || values.color !== user.avatar.color;
  const nameError = values.name.trim() ? undefined : t("common.required");

  const saveProfile = () => {
    if (nameError) return;
    updateMe({ name: values.name.trim(), avatar: { icon: values.icon, color: values.color } })
      .then(() => toast.show(t("profile.saved")))
      .catch((error) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" }));
    setDraft(null);
    setEditing(false);
  };

  const logout = async () => {
    const ok = await dialog.confirm({ title: t("profile.logout"), message: t("profile.logoutConfirm"), confirmText: t("profile.logout") });
    if (ok) await signOut();
  };

  // Same two-step flow as account deletion in the spec (screen 5.3): confirm, then a 10 s countdown that deletes
  // unless "Don't delete" is pressed.
  const remove = async () => {
    const sure = await dialog.confirm({
      title: t("profile.deleteTitle"),
      message: t("profile.deleteMessage"),
      confirmText: t("profile.deleteAccount"),
      destructive: true,
    });
    if (!sure) return;
    const final = await dialog.confirm({
      title: t("profile.deleteFinalTitle"),
      message: t("profile.deleteFinalMessage"),
      cancelText: t("profile.keep"),
      destructive: true,
      countdown: { seconds: DELETE_COUNTDOWN_S, autoConfirm: true },
    });
    if (!final) return;

    setDeleting(true);
    try {
      await deleteAccount();
      toast.show(t("profile.deleted"));
    } catch (error) {
      toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" });
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.profile")} />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, gap: spacing.lg, paddingBottom: bottomSpace }}>
        <View style={{ alignItems: "center", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg }}>
          <Avatar icon={values.icon} color={values.color} size={88} />
          <AppText variant="title">{values.name.trim() || user.name}</AppText>
          <AppText secondary>{user.email}</AppText>
          {!editing && <Button title={t("common.edit")} icon="pencil-outline" variant="text" onPress={() => setEditing(true)} />}
        </View>

        {editing && (
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.md }}>
            <TextField label={t("profile.name")} value={values.name} onChangeText={(name) => set({ name })} maxLength={50} error={draft ? nameError : undefined} />
            <IconPicker label={t("profile.icon")} sections={AVATAR_ICON_SECTIONS} value={values.icon} color={values.color} onChange={(icon) => set({ icon })} />
            <ColorPicker label={t("profile.color")} value={values.color} onChange={(color) => set({ color })} />
            <Button title={t("common.save")} icon="check" onPress={saveProfile} disabled={!changed || Boolean(nameError)} />
            <Button
              title={t("common.cancel")}
              variant="text"
              onPress={() => {
                setDraft(null);
                setEditing(false);
              }}
            />
          </View>
        )}

        <SettingsCard title={t("settings.reminders")}>
          <ToggleRow label={t("settings.notifications")} value={settings.notifications} onChange={(value) => setSetting("notifications", value)} />
          {settings.notifications && (
            <>
              {blocked && (
                <View style={{ gap: spacing.sm }}>
                  <AppText color={colors.danger}>{t("reminders.off")}</AppText>
                  <Button title={t("reminders.allow")} icon="bell-ring-outline" onPress={allow} />
                </View>
              )}
              <TimeField label={t("settings.reminderTime")} value={time ?? settings.reminderTime} onChange={changeTime} onBlur={() => setTime(null)} />
              <ReminderField label={t("settings.birthdayReminder")} kind="birthday" value={settings.birthdayReminder} onChange={(plan) => plan && setSetting("birthdayReminder", plan)} />
              <ReminderField label={t("settings.eventReminder")} kind="event" value={settings.eventReminder} onChange={(plan) => plan && setSetting("eventReminder", plan)} />
              <AppText variant="caption" secondary>
                {t("settings.remindersHint")}
              </AppText>
              {Platform.OS !== "web" && !blocked && (
                <Button title={t("settings.test")} icon="bell-ring-outline" variant="secondary" onPress={() => sendTestNotification("NotificationList", t("settings.testBody"))} />
              )}
            </>
          )}
        </SettingsCard>

        <SettingsCard title={t("nav.birthdays")}>
          <View>
            <ToggleRow label={t("settings.showAge")} value={settings.showAge} onChange={(value) => setSetting("showAge", value)} />
            <ToggleRow label={t("settings.showEvents")} value={settings.showEvents} onChange={(value) => setSetting("showEvents", value)} />
          </View>
          <Labeled label={t("settings.leapDay")}>
            <SegmentedSwitch<UserSettings["leapDay"]>
              options={[
                { value: "feb28", label: t("settings.feb28") },
                { value: "mar1", label: t("settings.mar1") },
              ]}
              value={settings.leapDay}
              onChange={(value) => setSetting("leapDay", value)}
            />
          </Labeled>
        </SettingsCard>

        <SettingsCard title={t("settings.appearance")}>
          <SelectField label={t("settings.language")} value={user.language} options={LANGUAGE_OPTIONS} onChange={(language) => save({ language })} />
          <Labeled label={t("settings.theme")}>
            <SegmentedSwitch options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))} value={user.theme} onChange={(theme) => save({ theme })} />
          </Labeled>
          <ChoiceField label={t("settings.firstDay")} value={String(settings.firstDayOfWeek)} options={weekdayOptions} onChange={(value) => setSetting("firstDayOfWeek", Number(value))} />
          <ChoiceField label={t("settings.dateFormat")} value={toDateFormat(settings.dateFormat)} options={dateFormatOptions} onChange={(value) => setSetting("dateFormat", toDateFormat(value))} />
        </SettingsCard>

        <DataSection />

        <SettingsCard title={t("settings.security")} flush>
          <SettingsLink icon="lock-reset" label={t("password.title")} hint={t("password.linkHint")} onPress={() => router.push("/password")} />
          <SettingsLink icon="cellphone-link" label={t("sessions.title")} hint={t("sessions.hint")} onPress={() => router.push("/sessions")} />
        </SettingsCard>

        <Button title={t("settings.reset")} icon="restore" variant="secondary" onPress={resetAll} />
        <Button title={t("profile.logout")} icon="logout" variant="secondary" onPress={logout} />
        <Button title={t("profile.deleteAccount")} icon="delete-outline" variant="danger" onPress={remove} loading={deleting} />

        <AppText variant="caption" secondary selectable style={{ textAlign: "center" }}>
          {t("profile.accountId", { id: user.id })}
        </AppText>
      </KeyboardAwareScrollView>
    </View>
  );
}

export default withSkeleton(ProfileScreen, { title: "nav.profile", left: "menu", shape: "cards" });
