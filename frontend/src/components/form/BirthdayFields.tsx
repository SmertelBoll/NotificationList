import { useMemo } from "react";
import { View } from "react-native";
import { daysInMonth } from "@/data/birthdays";
import { useI18n } from "@/i18n/I18nProvider";
import { spacing } from "@/theme/tokens";
import { formatMonth, todayLocal } from "@/utils/dates";
import { AppText } from "../AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { ChoiceField } from "../settings/PickerFields";
import { TextField } from "../TextField";

// As typed: day and year are text until the form is saved.
export type BirthdayDraft = { day: string; month: string; year: string };

const FIRST_YEAR = 1900;

// The dictionary key of what's wrong, or null.
export const birthdayProblem = ({ day, month, year }: BirthdayDraft) => {
  if (!day || !month) return "birthday.required";
  const today = todayLocal();
  const numericYear = year ? Number(year) : null;
  if (numericYear !== null && (year.length !== 4 || numericYear < FIRST_YEAR || numericYear > Number(today.slice(0, 4)))) return "birthday.badYear";
  if (Number(day) < 1 || Number(day) > daysInMonth(Number(month), numericYear)) return "birthday.noSuchDay";
  if (numericYear !== null && `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` > today) return "birthday.future";
  return null;
};

const digits = (text: string) => text.replace(/\D/g, "");

// Day, month and an optional year. Typed, not picked in a calendar: scrolling back to 1974 there takes forever.
export function BirthdayFields({ value, onChange, error }: { value: BirthdayDraft; onChange: (value: BirthdayDraft) => void; error?: string }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: formatMonth(i, lang) })), [lang]);
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ width: 72 }}>
          <TextField label={t("birthday.day")} value={value.day} onChangeText={(text) => onChange({ ...value, day: digits(text) })} keyboardType="number-pad" maxLength={2} placeholder="1" />
        </View>
        <View style={{ flex: 1 }}>
          <ChoiceField label={t("birthday.month")} value={value.month} options={months} onChange={(month) => onChange({ ...value, month })} placeholder={t("birthday.chooseMonth")} columns={3} />
        </View>
        <View style={{ width: 96 }}>
          <TextField label={t("birthday.year")} value={value.year} onChangeText={(text) => onChange({ ...value, year: digits(text) })} keyboardType="number-pad" maxLength={4} placeholder="—" />
        </View>
      </View>
      <AppText variant="caption" color={error ? colors.danger : colors.textSecondary}>
        {error ?? t("birthday.yearHint")}
      </AppText>
    </View>
  );
}
