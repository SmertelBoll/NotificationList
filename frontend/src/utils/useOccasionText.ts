import { useCallback } from "react";
import { daysBetween } from "@/data/birthdays";
import { CUSTOM_PRESET } from "@/data/reminders";
import type { ReminderPlan } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";

// "Today", "Tomorrow", "In 5 days".
export const useWhen = () => {
  const { t } = useI18n();
  return useCallback(
    (date: string, today: string) => {
      const left = daysBetween(today, date);
      if (left === 0) return t("dates.today");
      if (left === 1) return t("dates.tomorrow");
      return left > 0 ? t("when.inDays", { count: left }) : t("when.daysAgo", { count: -left });
    },
    [t]
  );
};

// The name of a reminder type; one put together by hand lists its days.
export const usePlanName = () => {
  const { t } = useI18n();
  return useCallback(
    (plan: ReminderPlan) => {
      if (plan.preset !== CUSTOM_PRESET) return t(`plan.${plan.preset}`);
      const before = plan.days.filter((day) => day > 0).sort((a, b) => b - a);
      const parts = [
        before.length ? t("plan.daysBefore", { days: before.join(", ") }) : null,
        plan.days.includes(0) ? t("plan.onDay") : null,
        plan.hourBefore ? t("plan.inHour") : null,
      ].filter(Boolean);
      return parts.length ? parts.join(" + ") : t("plan.none");
    },
    [t]
  );
};
