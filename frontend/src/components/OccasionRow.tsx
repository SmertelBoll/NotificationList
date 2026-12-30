import { Pressable, View } from "react-native";
import { router } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { initialOf, isMilestone, type Occasion } from "@/data/birthdays";
import { repeatId } from "@/data/repeats";
import { personColor, useSettings } from "@/data/look";
import type { Group } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { isHot } from "@/utils/useWide";
import { formatDayMonth } from "@/utils/dates";
import { useWhen } from "@/utils/useOccasionText";
import { AppText } from "./AppText";
import { InitialCircle } from "./InitialCircle";

export const openPerson = (id: string) => router.push({ pathname: "/person/[id]", params: { id } });
export const openEvent = (id: string) => router.push({ pathname: "/event/[id]", params: { id } });

// One birthday or event: in the list, in a day of the calendar, in the archive. Today's stands out in yellow.
export function OccasionRow({
  item,
  today,
  groups,
  onOpen,
  showDate = true,
}: {
  item: Occasion;
  today: string;
  groups: Map<string, Group>;
  // Runs before the screen opens (a sheet closes itself).
  onOpen?: () => void;
  // Off where every row has the same date, named above them.
  showDate?: boolean;
}) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { showAge } = useSettings();
  const when = useWhen();
  const isToday = item.date === today;
  const main = isToday ? colors.onAccent : colors.text;
  const second = isToday ? colors.onAccent : colors.textSecondary;

  const person = item.kind === "person" ? item.person : null;
  const event = item.kind === "event" ? item.event : null;
  const title = person ? person.name : event!.title;
  const age = item.kind === "person" && showAge ? item.age : null;
  const details = person
    ? [age !== null ? t("birthdays.turns", { count: age }) : null, person.groupId ? groups.get(person.groupId)?.name : null]
    : [event!.time, event!.repeat ? t(`repeat.${repeatId(event!.repeat)}`) : null, event!.note.split("\n")[0]];
  const subtitle = details.filter(Boolean).join(" · ");
  const done = person !== null && person.doneYear === Number(item.date.slice(0, 4));

  return (
    <Pressable
      onPress={() => {
        onOpen?.();
        if (person) openPerson(person.id);
        else openEvent(event!.id);
      }}
      accessibilityRole="button"
      style={(state) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 64,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: isToday ? (isHot(state) ? colors.accentPressed : colors.accent) : isHot(state) ? colors.selected : colors.surface,
      })}
    >
      <InitialCircle letter={initialOf(title)} color={person ? personColor(person, groups) : event!.color} square={!person} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <AppText variant="heading" numberOfLines={1} color={main} style={{ flexShrink: 1 }}>
            {title}
          </AppText>
          {isMilestone(age) && <MaterialCommunityIcons name="star-circle" size={18} color={isToday ? main : colors.mark} accessibilityLabel={t("birthdays.milestone")} />}
          {done && <MaterialCommunityIcons name="check-circle" size={18} color={second} accessibilityLabel={t("person.done")} />}
        </View>
        {subtitle ? (
          <AppText variant="caption" color={second} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {showDate && (
        <View style={{ alignItems: "flex-end" }}>
          <AppText variant="label" color={main}>
            {formatDayMonth(item.date, lang)}
          </AppText>
          <AppText variant="caption" color={second}>
            {when(item.date, today)}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
