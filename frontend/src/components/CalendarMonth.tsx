import { memo } from "react";
import { Pressable, View } from "react-native";
import { dayMarks, type DayMark, type Occasion } from "@/data/birthdays";
import { personColor } from "@/data/look";
import type { Group } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radius, spacing } from "@/theme/tokens";
import { formatDayMonth, formatMonthTitle, monthGrid } from "@/utils/dates";
import { AppText } from "./AppText";
import { InitialCircle } from "./InitialCircle";

const CELL_HEIGHT = 68;
const TITLE_HEIGHT = 44;
const GAP = spacing.md;
const PADDING = spacing.xs;

// Known in advance, so the list can open on any month without drawing the ones before it.
export const monthHeight = (year: number, month: number, firstDay: number) =>
  TITLE_HEIGHT + Math.ceil(monthGrid(year, month, firstDay).length / 7) * CELL_HEIGHT + PADDING * 2 + GAP;

// The more there is in a day, the smaller the letters: one big, two side by side, up to four in two rows.
const SIZES = [0, 32, 21, 19, 19];

type Props = {
  year: number;
  month: number;
  firstDay: number;
  today: string;
  byDate: Map<string, Occasion[]>;
  groups: Map<string, Group>;
  onPick: (date: string) => void;
};

export const CalendarMonth = memo(function CalendarMonth({ year, month, firstDay, today, byDate, groups, onPick }: Props) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  return (
    <View style={{ height: monthHeight(year, month, firstDay) - GAP, marginBottom: GAP }}>
      <View style={{ height: TITLE_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.sm }}>
        <AppText variant="heading" accessibilityRole="header">
          {formatMonthTitle(year, month, lang)}
        </AppText>
      </View>
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: PADDING }}>
        {monthGrid(year, month, firstDay).map((date, index) =>
          date ? (
            <DayCell key={date} date={date} isToday={date === today} items={byDate.get(date)} groups={groups} onPick={onPick} />
          ) : (
            <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, height: CELL_HEIGHT }} />
          )
        )}
      </View>
    </View>
  );
});

const markColor = ({ item }: DayMark, groups: Map<string, Group>) => (item.kind === "person" ? personColor(item.person, groups) : item.event.color);

function DayCell({ date, isToday, items = [], groups, onPick }: { date: string; isToday: boolean; items?: Occasion[]; groups: Map<string, Group>; onPick: (date: string) => void }) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const { marks, more } = dayMarks(items);
  const size = SIZES[marks.length + (more ? 1 : 0)];
  const names = items.map((item) => (item.kind === "person" ? item.person.name : item.event.title));
  return (
    <Pressable
      onPress={() => onPick(date)}
      accessibilityRole="button"
      accessibilityLabel={[formatDayMonth(date, lang), ...names].join(", ")}
      style={({ pressed }) => ({
        width: `${100 / 7}%`,
        height: CELL_HEIGHT,
        alignItems: "center",
        paddingTop: 2,
        borderRadius: radius.md,
        backgroundColor: pressed ? colors.selected : "transparent",
      })}
    >
      <View style={{ minWidth: 26, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: isToday ? colors.accent : "transparent" }}>
        <AppText variant="caption" allowFontScaling={false} color={isToday ? colors.onAccent : items.length ? colors.text : colors.textSecondary}>
          {Number(date.slice(8))}
        </AppText>
      </View>
      <View style={{ flex: 1, width: 44, flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignContent: "center", justifyContent: "center", gap: 2 }}>
        {marks.map((mark) => (
          <InitialCircle key={mark.key} letter={mark.letter} color={markColor(mark, groups)} size={size} square={mark.kind === "event"} />
        ))}
        {more > 0 && (
          <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.tonal }}>
            <AppText allowFontScaling={false} style={{ fontFamily: fonts.semibold, fontSize: more > 9 ? 8.5 : 10, includeFontPadding: false }}>
              {more > 99 ? "99+" : `+${more}`}
            </AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}
