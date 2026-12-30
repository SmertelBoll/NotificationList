import { useMemo, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { DEFAULT_COLOR } from "@/constants/appearance";
import { ageOn, nextBirthday } from "@/data/birthdays";
import { useRecord } from "@/data/hooks";
import { personColor, useGroupMap, useSettings, useSortedGroups, useToday } from "@/data/look";
import { removeEntity, saveEntity } from "@/data/store";
import type { Person, ReminderPlan } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayMonth } from "@/utils/dates";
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
import { BirthdayFields, birthdayProblem, type BirthdayDraft } from "@/components/form/BirthdayFields";
import { DeleteButton } from "@/components/form/DeleteButton";
import { ReminderField } from "@/components/form/ReminderField";
import { useReminderPermission } from "@/components/form/useReminderPermission";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TextField } from "@/components/TextField";
import { ToggleRow } from "@/components/ToggleRow";
import { withSkeleton } from "@/components/withSkeleton";

type FormValues = { name: string; birthday: BirthdayDraft; color: string | null; groupId: string | null; reminder: ReminderPlan | null; note: string; doneYear: number | null };

// Create ("new", with the day and month when added from the calendar) and edit share one form.
function PersonScreen() {
  const params = useLocalSearchParams<{ id: string; day?: string; month?: string; groupId?: string }>();
  const existing = useRecord("people", params.id === "new" ? null : params.id);
  const [initial] = useState<FormValues>(() => ({
    name: existing?.name ?? "",
    birthday: {
      day: String(existing?.day ?? params.day ?? ""),
      month: String(existing?.month ?? params.month ?? ""),
      year: String(existing?.year ?? ""),
    },
    color: existing?.color ?? null,
    groupId: existing?.groupId ?? params.groupId ?? null,
    reminder: existing?.reminder ?? null,
    note: existing?.note ?? "",
    doneYear: existing?.doneYear ?? null,
  }));
  if (params.id !== "new" && !existing) return <ScreenHeader left="back" />;
  return <PersonForm initial={initial} existing={existing} />;
}

function PersonForm({ initial, existing }: { initial: FormValues; existing: Person | undefined }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const dialog = useDialog();
  const bottomSpace = useBottomSpace();
  const padding = usePagePadding();
  const settings = useSettings();
  const today = useToday();
  const when = useWhen();
  const sortedGroups = useSortedGroups();
  const groupMap = useGroupMap();
  const askPermission = useReminderPermission();

  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initial), [values, initial]);
  const leaveAndSave = useLeaveAndSave(useUnsavedGuard(dirty && !saving));

  const nameError = values.name.trim() ? null : "common.required";
  const dateError = birthdayProblem(values.birthday);
  const invalid = Boolean(nameError || dateError);
  const group = values.groupId ? groupMap.get(values.groupId) : undefined;

  // Until one is picked: the group's; someone added before colors could be picked keeps theirs.
  const usualColor = group?.color ?? (existing ? personColor({ id: existing.id, groupId: null }, groupMap) : DEFAULT_COLOR);

  const numbers = { day: Number(values.birthday.day), month: Number(values.birthday.month), year: values.birthday.year ? Number(values.birthday.year) : null };
  const next = dateError ? null : nextBirthday(numbers, today, settings.leapDay);
  const nextYear = next ? Number(next.slice(0, 4)) : null;
  const age = next ? ageOn(numbers, next) : null;

  const save = () => {
    setSubmitted(true);
    if (invalid || saving) return;
    setSaving(true);
    leaveAndSave(
      () =>
        saveEntity("people", {
          ...existing,
          id: existing?.id ?? Crypto.randomUUID(),
          name: values.name.trim(),
          ...numbers,
          color: values.color ?? (group || existing ? null : DEFAULT_COLOR),
          groupId: group?.id ?? null,
          reminder: values.reminder,
          note: values.note.trim(),
          doneYear: values.doneYear,
        }),
      askPermission
    );
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await dialog.confirm({ title: t("person.deleteTitle", { name: existing.name }), confirmText: t("common.delete"), destructive: true });
    if (!ok) return;
    setSaving(true);
    leaveAndSave(() => removeEntity("people", existing.id));
  };

  const action = { title: t(existing ? "common.save" : "common.add"), onPress: save, loading: saving, muted: invalid };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader action={action} title={t(existing ? "person.edit" : "person.add")} left="back" right={existing ? <DeleteButton onPress={remove} /> : undefined} />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding, gap: spacing.lg, paddingBottom: bottomSpace }}>
        <Columns
          left={
            <>
              <TextField
                label={t("person.name")}
                value={values.name}
                onChangeText={(name) => set({ name })}
                maxLength={80}
                autoCapitalize="words"
                error={submitted && nameError ? t(nameError) : undefined}
              />
              <View style={{ gap: spacing.sm }}>
                <BirthdayFields value={values.birthday} onChange={(birthday) => set({ birthday })} error={submitted && dateError ? t(dateError) : undefined} />
                {next && (
                  <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md }}>
                    <AppText variant="heading">{formatDayMonth(next, lang, true)}</AppText>
                    <AppText secondary>{[when(next, today), age !== null ? t("birthdays.turns", { count: age }) : null].filter(Boolean).join(" · ")}</AppText>
                  </View>
                )}
              </View>

              <View style={{ gap: spacing.sm }}>
                <AppText variant="label">{t("person.group")}</AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  <Chip label={t("person.noGroup")} active={!group} onPress={() => set({ groupId: null, color: null })} />
                  {sortedGroups.map((item) => (
                    <Chip key={item.id} label={item.name} dot={item.color} active={item.id === group?.id} onPress={() => set({ groupId: item.id, color: null })} />
                  ))}
                  <Chip role="button" label={`+ ${t("groups.add")}`} active={false} onPress={() => router.push({ pathname: "/group/[id]", params: { id: "new" } })} />
                </View>
              </View>
            </>
          }
          right={
            <>
              <ColorPicker label={t("profile.color")} value={values.color ?? usualColor} onChange={(color) => set({ color })} />

              <ReminderField
                label={t("reminders.type")}
                kind="birthday"
                value={values.reminder}
                onChange={(reminder) => set({ reminder })}
                usual={group?.reminder ?? settings.birthdayReminder}
                group={group?.name}
              />
              {existing && nextYear !== null && (
                <View>
                  <ToggleRow label={t("person.done")} value={values.doneYear === nextYear} onChange={(on) => set({ doneYear: on ? nextYear : null })} />
                  <AppText variant="caption" secondary>
                    {t("person.doneHint", { year: nextYear })}
                  </AppText>
                </View>
              )}
              <TextField
                label={t("common.note")}
                value={values.note}
                onChangeText={(note) => set({ note })}
                placeholder={t("person.notePlaceholder")}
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

export default withSkeleton(PersonScreen, { title: (params) => (params.id === "new" ? "person.add" : "person.edit"), shape: "form" });
