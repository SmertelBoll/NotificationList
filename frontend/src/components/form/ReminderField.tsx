import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useSettings } from "@/data/look";
import { CUSTOM_DAYS, CUSTOM_PRESET, PRESETS, planOf } from "@/data/reminders";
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
  value: ReminderPlan | null;
  onChange: (plan: ReminderPlan | null) => void;
  // What null means here, e.g. the group's type. Without it a type must be chosen.
  inherited?: { label: string; plan: ReminderPlan };
};

// The reminder type of a person, event, group, or the default one: opens the list of types.
export function ReminderField(props: Props) {
  const { label, value, inherited } = props;
  const planName = usePlanName();
  const [open, setOpen] = useState(false);
  const plan = value ?? inherited?.plan ?? planOf("none");
  return (
    <>
      <FieldBox label={label} onPress={() => setOpen(true)}>
        <MaterialIcon name={plan.days.length || plan.hourBefore ? "bell-outline" : "bell-off-outline"} />
        <View style={{ flex: 1, paddingVertical: spacing.xs }}>
          <AppText>
            {planName(plan)}
            {plan.time ? `, ${plan.time}` : ""}
          </AppText>
          {!value && inherited && (
            <AppText variant="caption" secondary>
              {inherited.label}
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

function PlanModal({ label, kind, value, onChange, inherited, onClose }: Props & { onClose: () => void }) {
  const { t } = useI18n();
  const planName = usePlanName();
  const { reminderTime } = useSettings();
  const [draft, setDraft] = useState<ReminderPlan | null>(value ?? (inherited ? null : planOf("none")));
  const [time, setTime] = useState(value?.time ?? "");
  const badTime = Boolean(time) && !isValidTime(time);
  const custom = draft?.preset === CUSTOM_PRESET;

  const toggleDay = (day: number) =>
    setDraft((plan) => plan && { ...plan, days: plan.days.includes(day) ? plan.days.filter((other) => other !== day) : [...plan.days, day].sort((a, b) => b - a) });

  const done = () => {
    onChange(draft && { ...draft, time: time || null });
    onClose();
  };

  return (
    <FullScreenModal visible title={label} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}>
        {inherited && <PlanRow title={inherited.label} hint={planName(inherited.plan)} selected={draft === null} onPress={() => setDraft(null)} />}
        {PRESETS.filter((preset) => kind === "event" || !preset.eventOnly).map((preset) => (
          <PlanRow
            key={preset.id}
            title={t(`plan.${preset.id}`)}
            hint={t(`plan.${preset.id}.hint`)}
            selected={draft?.preset === preset.id}
            onPress={() => setDraft(planOf(preset.id))}
          />
        ))}
        {/* Starts from what was chosen, so a ready-made type can be adjusted. */}
        <PlanRow
          title={t("plan.custom")}
          hint={t("plan.custom.hint")}
          selected={custom}
          onPress={() => setDraft((plan) => ({ ...(plan ?? inherited?.plan ?? planOf("none")), preset: CUSTOM_PRESET, time: null }))}
        />
        {custom && draft && (
          <View style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
            <AppText variant="label">{t("plan.pickDays")}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {[...new Set([...CUSTOM_DAYS, ...draft.days])]
                .sort((a, b) => a - b)
                .map((day) => (
                  <Chip key={day} role="checkbox" label={day === 0 ? t("plan.onDay") : String(day)} active={draft.days.includes(day)} onPress={() => toggleDay(day)} />
                ))}
            </View>
            {kind === "event" && <ToggleRow label={t("plan.hourBefore")} value={draft.hourBefore} onChange={(hourBefore) => setDraft({ ...draft, hourBefore })} />}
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
