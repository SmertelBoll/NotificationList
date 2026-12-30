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
import { contrastOn } from "./IconCircle";

const CELL_HEIGHT = 56;
// Between the colored days.
const CELL_GAP = 3;
const TITLE_HEIGHT = 44;
const GAP = spacing.md;
const PADDING = spacing.sm;

// Known in advance, so the list can open on any month without drawing the ones before it.
export const monthHeight = (year: number, month: number, firstDay: number) =>
  TITLE_HEIGHT + Math.ceil(monthGrid(year, month, firstDay).length / 7) * CELL_HEIGHT + PADDING * 2 + GAP;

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
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", backgroundColor: colors.surface, borderRadius: radius.md, padding: PADDING }}>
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

// "+3" needs more room than a letter.
const widthOf = (key: string) => (key === "more" ? 1.4 : 1);

// A day with something in it is filled with its color, or split between several; the first letters are under the number.
function DayCell({ date, isToday, items = [], groups, onPick }: { date: string; isToday: boolean; items?: Occasion[]; groups: Map<string, Group>; onPick: (date: string) => void }) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const { marks, more } = dayMarks(items);
  const names = items.map((item) => (item.kind === "person" ? item.person.name : item.event.title));
  const parts = marks.map((mark) => ({ key: mark.key, letter: mark.letter, color: markColor(mark, groups) }));
  if (more > 0) parts.push({ key: "more", letter: more > 9 ? "9+" : `+${more}`, color: colors.tonal });
  const alone = parts.length === 1 ? parts[0].color : null;
  const numberColor = isToday ? colors.onAccent : alone ? contrastOn(alone) : parts.length ? colors.text : colors.textSecondary;
  return (
    <Pressable
      onPress={() => onPick(date)}
      accessibilityRole="button"
      accessibilityLabel={[formatDayMonth(date, lang), ...names].join(", ")}
      style={{ width: `${100 / 7}%`, height: CELL_HEIGHT, padding: CELL_GAP }}
    >
      {({ pressed }) => (
        <View style={{ flex: 1, borderRadius: 12, overflow: "hidden", justifyContent: "center", opacity: pressed && parts.length ? 0.7 : 1, backgroundColor: pressed && !parts.length ? colors.selected : "transparent" }}>
          <View style={{ position: "absolute", inset: 0, flexDirection: "row" }}>
            {parts.map((part) => (
              <View key={part.key} style={{ flex: widthOf(part.key), backgroundColor: part.color }} />
            ))}
          </View>
          {/* On several colors at once a number can't be read without a plate of its own. */}
          <View
            style={{
              alignSelf: "center",
              minWidth: 28,
              height: 20,
              paddingHorizontal: 4,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: isToday ? colors.accent : parts.length > 1 ? colors.surface : "transparent",
            }}
          >
            <AppText variant="label" allowFontScaling={false} color={numberColor}>
              {Number(date.slice(8))}
            </AppText>
          </View>
          {parts.length > 0 && (
            <View style={{ flexDirection: "row", height: 18, alignItems: "center" }}>
              {parts.map((part) => (
                <AppText
                  key={part.key}
                  allowFontScaling={false}
                  numberOfLines={1}
                  ellipsizeMode="clip"
                  color={part.key === "more" ? colors.text : contrastOn(part.color)}
                  style={{ flex: widthOf(part.key), textAlign: "center", fontFamily: fonts.semibold, fontSize: alone ? 13 : part.key === "more" ? 9 : 10, lineHeight: 18, includeFontPadding: false }}
                >
                  {part.letter}
                </AppText>
              ))}
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}
