import { ScrollView, View } from "react-native";
import type { Occasion } from "@/data/birthdays";
import type { Group } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { spacing } from "@/theme/tokens";
import { addEvent, addPerson } from "@/utils/useAddOccasion";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { OccasionRow } from "./OccasionRow";

type Props = {
  day: string;
  items: Occasion[];
  today: string;
  groups: Map<string, Group>;
  // Runs before another screen opens: a sheet closes itself.
  onLeave?: () => void;
  maxHeight?: number;
  // Always in view, beside the calendar: no bright button among the day's own rows.
  quiet?: boolean;
};

// What is on one day of the calendar, and adding something to it.
export function DayDetails({ day, items, today, groups, onLeave, maxHeight, quiet }: Props) {
  const { t } = useI18n();
  const then = (open: () => void) => () => {
    onLeave?.();
    open();
  };
  return (
    <>
      {items.length ? (
        <ScrollView style={{ maxHeight, flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: spacing.xs }}>
          {items.map((item) => (
            <OccasionRow key={item.key} item={item} today={today} groups={groups} onOpen={onLeave} showDate={false} />
          ))}
        </ScrollView>
      ) : (
        <AppText secondary>{t("calendar.emptyDay")}</AppText>
      )}
      <View style={{ gap: spacing.sm }}>
        {quiet && (
          <AppText variant="caption" secondary>
            {t("add.title")}
          </AppText>
        )}
        <Button title={t("add.birthday")} icon="cake-variant-outline" variant={quiet ? "secondary" : "primary"} onPress={then(() => addPerson(day))} />
        <Button title={t("add.event")} icon="calendar-plus" variant="secondary" onPress={then(() => addEvent(day))} />
        <Button title={t("add.regular")} icon="calendar-sync-outline" variant="secondary" onPress={then(() => addEvent(day, true))} />
      </View>
    </>
  );
}
