import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useSettings } from "@/data/look";
import { DAY_CHOICES, planOf } from "@/data/reminders";
import type { ReminderPlan } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { usePlanName } from "@/utils/useOccasionText";
import { AppText } from "../AppText";
import { Button } from "../Button";
import { Chip } from "../Chip";
import { FullScreenModal } from "../FullScreenModal";
import { FieldBox } from "../settings/PickerFields";
import { TimeField, isValidTime } from "../TimeField";
import { ToggleRow } from "../ToggleRow";

type Kind = "birthday" | "event";
type Props = {
  label: string;
  kind: Kind;
  // null: not chosen here.
  value: ReminderPlan | null;
  onChange: (plan: ReminderPlan | null) => void;
  // What counts until something is chosen, and what choosing starts from.
  usual: ReminderPlan;
  // The person's group: they can go by its reminders instead of their own.
  group?: string;
};

// The reminders of a person, event, group, or the usual ones: opens the days to choose from.
export function ReminderField(props: Props) {
  const { label, value, usual, group } = props;
  const { t } = useI18n();
  const planName = usePlanName();
  const [open, setOpen] = useState(false);
  const plan = value ?? usual;
  return (
    <>
      <FieldBox label={label} onPress={() => setOpen(true)}>
        <MaterialIcon name={plan.days.length || plan.hourBefore ? "bell-outline" : "bell-off-outline"} />
        <View style={{ flex: 1, paddingVertical: spacing.xs }}>
          <AppText>
            {planName(plan)}
            {plan.time ? `, ${plan.time}` : ""}
          </AppText>
          {!value && group && (
            <AppText variant="caption" secondary>
              {t("reminders.asGroup", { name: group })}
            </AppText>
          )}
        </View>
      </FieldBox>
      {open && <PlanModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function MaterialIcon({ name }: { name: "bell-outline" | "bell-off-outline" }) {
  const { colors } = useTheme();
  return <MaterialCommunityIcons name={name} size={22} color={colors.textSecondary} />;
}

function PlanModal({ label, kind, value, onChange, usual, group, onClose }: Props & { onClose: () => void }) {
  const { t } = useI18n();
  const planName = usePlanName();
  const { reminderTime } = useSettings();
  // null: as in the group.
  const [draft, setDraft] = useState<ReminderPlan | null>(value ?? (group ? null : usual));
  const [time, setTime] = useState(draft?.time ?? "");
  const badTime = Boolean(time) && !isValidTime(time);

  const toggleDay = (day: number) =>
    setDraft((plan) => plan && { ...plan, days: plan.days.includes(day) ? plan.days.filter((other) => other !== day) : [...plan.days, day].sort((a, b) => b - a) });

  const choose = () => {
    if (draft) return;
    setDraft(usual);
    setTime(usual.time ?? "");
  };

  const done = () => {
    onChange(draft && planOf(draft.days, draft.days.length ? time || null : null, draft.hourBefore));
    onClose();
  };

  return (
    <FullScreenModal visible title={label} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}>
        {group && (
          <>
            <PlanRow title={t("reminders.asGroup", { name: group })} hint={planName(usual)} selected={!draft} onPress={() => setDraft(null)} />
            <PlanRow title={t("plan.custom")} hint={t("plan.custom.hint")} selected={Boolean(draft)} onPress={choose} />
          </>
        )}
        {draft && (
          <View style={{ gap: spacing.sm, paddingVertical: group ? spacing.sm : 0 }}>
            <AppText variant="label">{t("plan.pickDays")}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {[...new Set([...DAY_CHOICES, ...draft.days])]
                .sort((a, b) => a - b)
                .map((day) => (
                  <Chip key={day} role="checkbox" label={day === 0 ? t("plan.onDay") : String(day)} active={draft.days.includes(day)} onPress={() => toggleDay(day)} />
                ))}
            </View>
            {kind === "event" && <ToggleRow label={t("plan.hourBefore")} value={draft.hourBefore} onChange={(hourBefore) => setDraft({ ...draft, hourBefore })} />}
            <AppText variant="caption" secondary>
              {planName(draft)}
            </AppText>
          </View>
        )}
      </ScrollView>
      <View style={{ padding: spacing.md, gap: spacing.md }}>
        {draft && draft.days.length > 0 && (
          <TimeField label={t("plan.time")} value={time} onChange={setTime} placeholder={reminderTime} error={badTime ? t("time.invalid") : undefined} />
        )}
        <Button title={t("common.done")} onPress={done} disabled={badTime} />
      </View>
    </FullScreenModal>
  );
}

function PlanRow({ title, hint, selected, onPress }: { title: string; hint: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => ({
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        minHeight: 56,
        justifyContent: "center",
        borderRadius: radius.md,
        backgroundColor: selected ? colors.accent : pressed ? colors.selected : colors.surface,
      })}
    >
      <AppText color={selected ? colors.onAccent : colors.text}>{title}</AppText>
      <AppText variant="caption" color={selected ? colors.onAccent : colors.textSecondary}>
        {hint}
      </AppText>
    </Pressable>
  );
}
