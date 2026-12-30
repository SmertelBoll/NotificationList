import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { Occasion } from "@/data/birthdays";
import { personColor } from "@/data/look";
import type { Group } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayMonth, formatMonthTitle, monthGrid, weekdayNames } from "@/utils/dates";
import { useWhen } from "@/utils/useOccasionText";
import { useWheelSteps } from "@/utils/useWheelSteps";
import { isHot } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { DayDetails } from "./DayDetails";
import { contrastOn } from "./IconCircle";
import { IconButton } from "./IconButton";
import { ScreenHeader } from "./ScreenHeader";

const PANEL_WIDTH = 320;
// An entry and the gap under it. Multiples of 4 stay whole pixels at Windows' 125, 150 and 175 %; anything else is
// rounded now up, now down, and the gaps come out uneven.
const GAP = 4;
const LINE = 20 + GAP;
// The day's number with the room around it.
const NUMBER_ROOM = 38;

type Props = {
  today: string;
  firstDay: number;
  byDate: Map<string, Occasion[]>;
  groups: Map<string, Group>;
  // The first and the last year there is anything for.
  years: [number, number];
  filters: ReactNode;
};

// The calendar on a computer: one month over the whole screen, with names in it, and the picked day beside it.
// The arrows and the wheel go from month to month.
export function CalendarDesk({ today, firstDay, byDate, groups, years, filters }: Props) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const when = useWhen();
  const [day, setDay] = useState(today);
  // Months since year 0.
  const current = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  const [shown, setShown] = useState(current);
  const [gridHeight, setGridHeight] = useState(0);

  const year = Math.floor(shown / 12);
  const month = shown % 12;
  const cells = monthGrid(year, month, firstDay);
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => cells[week * 7 + i] ?? null));
  const lines = Math.max(1, Math.floor((gridHeight / weeks.length - NUMBER_ROOM) / LINE));
  const [firstYear, lastYear] = years;
  const move = useCallback((by: number) => setShown((value) => Math.min(lastYear * 12 + 11, Math.max(firstYear * 12, value + by))), [firstYear, lastYear]);
  const card = useRef<ComponentRef<typeof View>>(null);
  useWheelSteps(card, move);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={formatMonthTitle(year, month, lang)}
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            {filters}
            <View style={{ width: spacing.sm }} />
            <IconButton icon="chevron-left" label={t("dates.previousMonth")} onPress={() => move(-1)} />
            <Button
              title={t("dates.today")}
              variant="secondary"
              style={{ minHeight: 40, paddingHorizontal: spacing.md }}
              onPress={() => {
                setShown(current);
                setDay(today);
              }}
            />
            <IconButton icon="chevron-right" label={t("dates.nextMonth")} onPress={() => move(1)} />
          </View>
        }
      />
      <View style={{ flex: 1, flexDirection: "row", gap: spacing.md, padding: spacing.lg, paddingTop: spacing.sm }}>
        <View ref={card} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", paddingVertical: spacing.sm }}>
            {weekdayNames(lang, firstDay).map((name) => (
              <AppText key={name} variant="caption" secondary style={{ flex: 1, textAlign: "center", textTransform: "capitalize" }}>
                {name}
              </AppText>
            ))}
          </View>
          <View style={{ flex: 1 }} onLayout={(event) => setGridHeight(event.nativeEvent.layout.height)}>
            {weeks.map((week, row) => (
              <View key={row} style={{ flex: 1, flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.selected }}>
                {week.map((date, column) => (
                  <View key={column} style={{ flex: 1, minWidth: 0, borderLeftWidth: column ? 1 : 0, borderLeftColor: colors.selected }}>
                    {date && <Day date={date} isToday={date === today} picked={date === day} items={byDate.get(date) ?? []} groups={groups} lines={lines} onPick={setDay} />}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        <View style={{ width: PANEL_WIDTH, alignSelf: "flex-start", maxHeight: "100%", gap: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md }}>
          <View>
            <AppText variant="heading">{formatDayMonth(day, lang, true)}</AppText>
            <AppText variant="caption" secondary>
              {when(day, today)}
            </AppText>
          </View>
          <DayDetails day={day} items={byDate.get(day) ?? []} today={today} groups={groups} quiet />
        </View>
      </View>
    </View>
  );
}

type DayProps = { date: string; isToday: boolean; picked: boolean; items: Occasion[]; groups: Map<string, Group>; lines: number; onPick: (date: string) => void };

function Day({ date, isToday, picked, items, groups, lines, onPick }: DayProps) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const entries = items.map((item) =>
    item.kind === "person"
      ? { key: item.key, name: item.person.name, color: personColor(item.person, groups) }
      : { key: item.key, name: [item.event.time, item.event.title].filter(Boolean).join(" "), color: item.event.color }
  );
  // The last line says how many more there are.
  const visible = entries.length > lines ? entries.slice(0, lines - 1) : entries;
  const more = entries.length - visible.length;
  return (
    <Pressable
      onPress={() => onPick(date)}
      accessibilityRole="button"
      accessibilityLabel={[formatDayMonth(date, lang), ...entries.map((entry) => entry.name)].join(", ")}
      aria-pressed={picked}
      style={(state) => ({ flex: 1, padding: 4, gap: GAP, overflow: "hidden", backgroundColor: picked || isHot(state) ? colors.selected : "transparent" })}
    >
      <View style={{ alignSelf: "flex-start", minWidth: 26, height: 26, paddingHorizontal: 5, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: isToday ? colors.accent : "transparent" }}>
        <AppText variant="label" color={isToday ? colors.onAccent : entries.length || picked ? colors.text : colors.textSecondary}>
          {Number(date.slice(8))}
        </AppText>
      </View>
      {visible.map((entry) => (
        <View key={entry.key} style={{ height: LINE - GAP, justifyContent: "center", paddingHorizontal: 6, borderRadius: 6, backgroundColor: entry.color }}>
          <AppText variant="caption" numberOfLines={1} color={contrastOn(entry.color)} style={{ fontSize: 12, lineHeight: 16 }}>
            {entry.name}
          </AppText>
        </View>
      ))}
      {more > 0 && (
        <AppText variant="caption" secondary style={{ paddingHorizontal: 6, fontSize: 12, lineHeight: LINE - GAP }}>
          +{more}
        </AppText>
      )}
    </Pressable>
  );
}
