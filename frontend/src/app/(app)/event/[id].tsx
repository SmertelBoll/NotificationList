import { useMemo, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { DEFAULT_COLOR } from "@/constants/appearance";
import { isPast } from "@/data/birthdays";
import { useRecord } from "@/data/hooks";
import { useSettings, useToday } from "@/data/look";
import { removeEntity, saveEntity } from "@/data/store";
import { nextDate, repeatId, REPEATS } from "@/data/repeats";
import type { EventItem, ReminderPlan, Repeat } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { todayLocal } from "@/utils/dates";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { useLeaveAndSave } from "@/utils/useLeaveAndSave";
import { useWhen } from "@/utils/useOccasionText";
import { useUnsavedGuard } from "@/utils/useUnsavedGuard";
import { usePagePadding } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { useDialog } from "@/components/AppDialog";
import { BottomActionButton } from "@/components/BottomActionButton";
import { Chip } from "@/components/Chip";
import { ColorPicker } from "@/components/ColorPicker";
import { Columns } from "@/components/Columns";
import { DateField } from "@/components/DateField";
import { DeleteButton } from "@/components/form/DeleteButton";
import { ReminderField } from "@/components/form/ReminderField";
import { useReminderPermission } from "@/components/form/useReminderPermission";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TextField } from "@/components/TextField";
import { TimeField, isValidTime } from "@/components/TimeField";
import { withSkeleton } from "@/components/withSkeleton";

type FormValues = { title: string; date: string; time: string; repeat: Repeat | null; color: string; reminder: ReminderPlan | null; note: string };

function EventScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string; regular?: string }>();
  const existing = useRecord("events", params.id === "new" ? null : params.id);
  const [initial] = useState<FormValues>(() => ({
    title: existing?.title ?? "",
    date: existing?.date ?? params.date ?? todayLocal(),
    time: existing?.time ?? "",
    repeat: existing?.repeat ?? (params.regular ? { unit: "week", every: 1 } : null),
    color: existing?.color ?? DEFAULT_COLOR,
    reminder: existing?.reminder ?? null,
    note: existing?.note ?? "",
  }));
  if (params.id !== "new" && !existing) return <ScreenHeader left="back" />;
  return <EventForm initial={initial} existing={existing} />;
}

// A one-time or regular event. A one-time one that is over sits in the archive; moving it to a later date brings it back.
function EventForm({ initial, existing }: { initial: FormValues; existing: EventItem | undefined }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const dialog = useDialog();
  const bottomSpace = useBottomSpace();
  const padding = usePagePadding();
  const settings = useSettings();
  const today = useToday();
  const when = useWhen();
  const askPermission = useReminderPermission();

  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initial), [values, initial]);
  const leaveAndSave = useLeaveAndSave(useUnsavedGuard(dirty && !saving));

  const titleError = values.title.trim() ? null : "common.required";
  const timeError = values.time && !isValidTime(values.time) ? "time.invalid" : null;
  const invalid = Boolean(titleError || timeError);
  const over = !timeError && isPast({ date: values.date, time: values.time || null, repeat: values.repeat }, new Date());
  const next = timeError ? values.date : nextDate({ date: values.date, time: values.time || null, repeat: values.repeat }, new Date());
  const repeats = [null, ...REPEATS];

  const save = () => {
    setSubmitted(true);
    if (invalid || saving) return;
    setSaving(true);
    leaveAndSave(
      () =>
        saveEntity("events", {
          ...existing,
          id: existing?.id ?? Crypto.randomUUID(),
          title: values.title.trim(),
          date: values.date,
          time: values.time || null,
          repeat: values.repeat,
          color: values.color,
          reminder: values.reminder,
          note: values.note.trim(),
        }),
      over ? undefined : askPermission
    );
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await dialog.confirm({ title: t("event.deleteTitle", { name: existing.title }), confirmText: t("common.delete"), destructive: true });
    if (!ok) return;
    setSaving(true);
    leaveAndSave(() => removeEntity("events", existing.id));
  };

  const action = { title: t(existing ? "common.save" : "common.add"), onPress: save, loading: saving, muted: invalid };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader action={action} title={t(existing ? "event.edit" : "event.add")} left="back" right={existing ? <DeleteButton onPress={remove} /> : undefined} />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding, gap: spacing.lg, paddingBottom: bottomSpace }}>
        <Columns
          left={
            <>
              {over && (
                <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md }}>
                  <AppText secondary>{t("event.over")}</AppText>
                </View>
              )}
              <TextField label={t("event.title")} value={values.title} onChangeText={(title) => set({ title })} maxLength={80} error={submitted && titleError ? t(titleError) : undefined} />
              <ColorPicker label={t("profile.color")} value={values.color} onChange={(color) => set({ color })} />
              <View style={{ gap: spacing.xs }}>
                <DateField label={t("event.date")} value={values.date} onChange={(date) => set({ date })} />
                {/* The field itself says "Today". */}
                {next !== today && (
                  <AppText variant="caption" secondary>
                    {when(next, today)}
                  </AppText>
                )}
              </View>
              <View style={{ gap: spacing.xs }}>
                <TimeField label={t("event.time")} value={values.time} onChange={(time) => set({ time })} placeholder={t("event.allDay")} error={submitted && timeError ? t(timeError) : undefined} />
                {!values.repeat && (
                  <AppText variant="caption" secondary>
                    {t("event.archiveHint")}
                  </AppText>
                )}
              </View>
            </>
          }
          right={
            <>
              <View style={{ gap: spacing.sm }}>
                <AppText variant="label">{t("repeat.label")}</AppText>
                <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {repeats.map((repeat) => {
                    const id = repeat ? repeatId(repeat) : "none";
                    return <Chip key={id} label={t(`repeat.${id}`)} active={id === (values.repeat ? repeatId(values.repeat) : "none")} onPress={() => set({ repeat })} />;
                  })}
                </View>
                {values.repeat && (
                  <AppText variant="caption" secondary>
                    {t("repeat.hint")}
                  </AppText>
                )}
              </View>
              <ReminderField
                label={t("reminders.type")}
                kind="event"
                value={values.reminder}
                onChange={(reminder) => set({ reminder })}
                usual={settings.eventReminder}
              />
              <TextField
                label={t("common.note")}
                value={values.note}
                onChangeText={(note) => set({ note })}
                maxLength={2000}
                multiline
                style={{ minHeight: 112, paddingVertical: spacing.sm, textAlignVertical: "top" }}
              />
            </>
          }
        />
      </KeyboardAwareScrollView>
      <BottomActionButton {...action} />
    </View>
  );
}

export default withSkeleton(EventScreen, { title: (params) => (params.id === "new" ? "event.add" : "event.edit"), shape: "form" });
