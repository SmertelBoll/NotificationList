import { useMemo, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { GROUP_ICON_SECTIONS, QUICK_COLORS } from "@/constants/appearance";
import { nextBirthday, ageOn } from "@/data/birthdays";
import { useCollection, useRecord } from "@/data/hooks";
import { useGroupMap, useSettings, useToday } from "@/data/look";
import { getSnapshot, removeEntity, saveEntities, saveEntity } from "@/data/store";
import type { Group, ReminderPlan } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { compareIso } from "@/utils/dates";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { useLeaveAndSave } from "@/utils/useLeaveAndSave";
import { useUnsavedGuard } from "@/utils/useUnsavedGuard";
import { usePagePadding } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { useDialog } from "@/components/AppDialog";
import { BottomActionButton } from "@/components/BottomActionButton";
import { Button } from "@/components/Button";
import { ColorPicker } from "@/components/ColorPicker";
import { Columns } from "@/components/Columns";
import { DeleteButton } from "@/components/form/DeleteButton";
import { ReminderField } from "@/components/form/ReminderField";
import { IconPicker } from "@/components/IconPicker";
import { OccasionRow } from "@/components/OccasionRow";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TextField } from "@/components/TextField";
import { withSkeleton } from "@/components/withSkeleton";

type FormValues = { name: string; icon: string; color: string; reminder: ReminderPlan | null };

function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = useRecord("groups", id === "new" ? null : id);
  const [initial] = useState<FormValues>(() => {
    // A new group gets a color no other group has yet.
    const used = new Set(getSnapshot("groups").map((group) => group.color.toLowerCase()));
    return {
      name: existing?.name ?? "",
      icon: existing?.icon ?? "account-group",
      color: existing?.color ?? QUICK_COLORS.find((color) => !used.has(color)) ?? QUICK_COLORS[0],
      reminder: existing?.reminder ?? null,
    };
  });
  if (id !== "new" && !existing) return <ScreenHeader left="back" />;
  return <GroupForm initial={initial} existing={existing} />;
}

function GroupForm({ initial, existing }: { initial: FormValues; existing: Group | undefined }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const dialog = useDialog();
  const bottomSpace = useBottomSpace();
  const padding = usePagePadding();
  const settings = useSettings();
  const today = useToday();
  const people = useCollection("people");
  const groupMap = useGroupMap();

  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initial), [values, initial]);
  const leaveAndSave = useLeaveAndSave(useUnsavedGuard(dirty && !saving));
  const nameError = values.name.trim() ? null : "common.required";

  const members = useMemo(
    () =>
      people
        .filter((person) => existing && person.groupId === existing.id)
        .map((person) => ({ person, date: nextBirthday(person, today, settings.leapDay) }))
        .sort((a, b) => compareIso(a.date, b.date)),
    [people, existing, today, settings.leapDay]
  );

  const save = () => {
    setSubmitted(true);
    if (nameError || saving) return;
    setSaving(true);
    leaveAndSave(() => saveEntity("groups", { ...existing, id: existing?.id ?? Crypto.randomUUID(), ...values, name: values.name.trim() }));
  };

  // The people stay, without a group.
  const remove = async () => {
    if (!existing) return;
    const ok = await dialog.confirm({
      title: t("groups.deleteTitle", { name: existing.name }),
      message: members.length ? t("groups.deleteMessage") : undefined,
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    leaveAndSave(async () => {
      await saveEntities("people", members.map(({ person }) => ({ ...person, groupId: null })));
      await removeEntity("groups", existing.id);
    });
  };

  // Beside the name while the group has no members to show there.
  const look = (
    <>
      <IconPicker label={t("profile.icon")} sections={GROUP_ICON_SECTIONS} value={values.icon} color={values.color} onChange={(icon) => set({ icon })} />
      <ColorPicker label={t("profile.color")} value={values.color} onChange={(color) => set({ color })} />
    </>
  );
  const action = { title: t(existing ? "common.save" : "common.add"), onPress: save, loading: saving, muted: Boolean(nameError) };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader action={action} title={t(existing ? "groups.edit" : "groups.add")} left="back" right={existing ? <DeleteButton onPress={remove} /> : undefined} />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding, gap: spacing.lg, paddingBottom: bottomSpace }}>
        <Columns
          left={
            <>
              <TextField label={t("groups.name")} value={values.name} onChangeText={(name) => set({ name })} maxLength={40} error={submitted && nameError ? t(nameError) : undefined} />
              <View style={{ gap: spacing.xs }}>
                <ReminderField
                  label={t("reminders.type")}
                  kind="birthday"
                  value={values.reminder}
                  onChange={(reminder) => set({ reminder })}
                  usual={settings.birthdayReminder}
                />
                <AppText variant="caption" secondary>
                  {t("groups.reminderHint")}
                </AppText>
              </View>
              {existing && look}
            </>
          }
          right={
            <>
              {!existing && look}
              {existing && (
                <View style={{ gap: spacing.sm }}>
                  <AppText variant="heading">{t("groups.members")}</AppText>
                  {members.map(({ person, date }) => (
                    <OccasionRow key={person.id} item={{ key: person.id, date, kind: "person", person, age: ageOn(person, date) }} today={today} groups={groupMap} />
                  ))}
                  <Button variant="secondary" icon="plus" title={t("person.add")} onPress={() => router.push({ pathname: "/person/[id]", params: { id: "new", groupId: existing.id } })} />
                </View>
              )}
            </>
          }
        />
      </KeyboardAwareScrollView>
      <BottomActionButton {...action} />
    </View>
  );
}

export default withSkeleton(GroupScreen, { title: (params) => (params.id === "new" ? "groups.add" : "groups.edit"), shape: "form" });
