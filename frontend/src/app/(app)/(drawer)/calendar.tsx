import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { useFocusEffect, usePathname } from "expo-router";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { occasionsOfYear, type Occasion } from "@/data/birthdays";
import { useCollection } from "@/data/hooks";
import { useGroupMap, useSettings, useToday } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { formatDayMonth, weekdayNames } from "@/utils/dates";
import { addEvent, addPerson, useAddOccasion } from "@/utils/useAddOccasion";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { useWhen } from "@/utils/useOccasionText";
import { AppSheet } from "@/components/AppSheet";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { CalendarMonth, monthHeight } from "@/components/CalendarMonth";
import { Chip } from "@/components/Chip";
import { Fab } from "@/components/Fab";
import { IconButton } from "@/components/IconButton";
import { OccasionRow } from "@/components/OccasionRow";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { withSkeleton } from "@/components/withSkeleton";

// From January of last year to December five years ahead.
const YEARS_BACK = 1;
const YEARS_AHEAD = 5;

const MENU_SCREENS = ["/", "/reminders", "/people", "/groups", "/archive", "/profile"];

// What can be shown or hidden.
const KINDS = [
  { key: "showBirthdays", label: "nav.birthdays" },
  { key: "showEvents", label: "remindersPage.once" },
  { key: "showRegular", label: "remindersPage.regular" },
] as const;

type Month = { key: string; year: number; month: number };

// Every month one under another; the days carry the first letters of the names. A tap on a day shows who it is.
function CalendarScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const bottomSpace = useBottomSpace();
  const today = useToday();
  const settings = useSettings();
  const { leapDay, showBirthdays, showEvents, showRegular, firstDayOfWeek } = settings;
  const { updateMe } = useAuth();
  const toast = useToast();
  const people = useCollection("people");
  const events = useCollection("events");
  const groups = useGroupMap();
  const add = useAddOccasion();
  const list = useRef<FlatList<Month>>(null);
  const [day, setDay] = useState<string | null>(null);

  const thisYear = Number(today.slice(0, 4));
  const months = useMemo<Month[]>(
    () =>
      Array.from({ length: (YEARS_BACK + YEARS_AHEAD + 1) * 12 }, (_, i) => {
        const year = thisYear - YEARS_BACK + Math.floor(i / 12);
        return { key: `${year}-${i % 12}`, year, month: i % 12 };
      }),
    [thisYear]
  );
  const layout = useMemo(() => {
    let offset = spacing.sm;
    return months.map(({ year, month }, index) => {
      const length = monthHeight(year, month, firstDayOfWeek);
      const place = { length, offset, index };
      offset += length;
      return place;
    });
  }, [months, firstDayOfWeek]);
  const currentIndex = YEARS_BACK * 12 + Number(today.slice(5, 7)) - 1;

  // Opened again from the menu: back at today. After a form opened from here the place stays.
  const path = usePathname();
  const left = useRef(false);
  useEffect(() => {
    if (MENU_SCREENS.includes(path)) left.current = true;
  }, [path]);
  useFocusEffect(
    useCallback(() => {
      if (!left.current) return;
      left.current = false;
      // Once the screen is shown: a hidden list doesn't scroll.
      const frame = requestAnimationFrame(() => list.current?.scrollToIndex({ index: currentIndex, animated: false }));
      return () => cancelAnimationFrame(frame);
    }, [currentIndex])
  );

  const byDate = useMemo(() => {
    const shownPeople = showBirthdays ? people : [];
    const shownEvents = events.filter((event) => (event.repeat ? showRegular : showEvents));
    const map = new Map<string, Occasion[]>();
    for (let year = thisYear - YEARS_BACK; year <= thisYear + YEARS_AHEAD; year += 1) {
      for (const item of occasionsOfYear(shownPeople, shownEvents, year, leapDay)) {
        const items = map.get(item.date);
        if (items) items.push(item);
        else map.set(item.date, [item]);
      }
    }
    return map;
  }, [people, events, showBirthdays, showEvents, showRegular, thisYear, leapDay]);

  // Kept with the settings, so it is the same on every device.
  const toggle = (key: (typeof KINDS)[number]["key"]) =>
    updateMe({ settings: { [key]: !settings[key] } }).catch((error) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" }));

  const when = useWhen();
  const pick = useCallback((date: string) => setDay(date), []);
  const close = () => setDay(null);
  const dayItems = (day && byDate.get(day)) || [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={t("nav.calendar")}
        right={<IconButton plain size={44} icon="calendar-today" label={t("dates.today")} onPress={() => list.current?.scrollToIndex({ index: currentIndex, animated: true })} />}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, marginBottom: spacing.sm }}
          contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md }}
        >
          {KINDS.map(({ key, label }) => (
            <Chip key={key} role="checkbox" label={t(label)} active={settings[key]} onPress={() => toggle(key)} />
          ))}
        </ScrollView>
        {/* The list's own margin and the month's: each name stands over its column. */}
        <View style={{ flexDirection: "row", paddingHorizontal: spacing.sm * 2 }}>
          {weekdayNames(lang, firstDayOfWeek).map((name) => (
            <AppText key={name} variant="caption" secondary style={{ flex: 1, textAlign: "center", textTransform: "capitalize" }}>
              {name}
            </AppText>
          ))}
        </View>
      </ScreenHeader>
      <FlatList
        // The first day of the week changes the heights: start over.
        key={firstDayOfWeek}
        ref={list}
        data={months}
        keyExtractor={(month) => month.key}
        initialScrollIndex={currentIndex}
        getItemLayout={(_, index) => layout[index]}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={7}
        contentContainerStyle={{ paddingTop: spacing.sm, paddingHorizontal: spacing.sm, paddingBottom: bottomSpace }}
        renderItem={({ item }) => <CalendarMonth year={item.year} month={item.month} firstDay={firstDayOfWeek} today={today} byDate={byDate} groups={groups} onPick={pick} />}
      />
      <Fab label={t("add.title")} onPress={add} />

      <AppSheet visible={day !== null} title={day ? `${formatDayMonth(day, lang, true)} · ${when(day, today)}` : ""} onClose={close}>
        {dayItems.length ? (
          <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: spacing.xs }}>
            {dayItems.map((item) => (
              <OccasionRow key={item.key} item={item} today={today} groups={groups} onOpen={close} showDate={false} />
            ))}
          </ScrollView>
        ) : (
          <AppText secondary>{t("calendar.emptyDay")}</AppText>
        )}
        <View style={{ gap: spacing.sm }}>
          <Button
            title={t("add.birthday")}
            icon="cake-variant-outline"
            onPress={() => {
              close();
              addPerson(day!);
            }}
          />
          <Button
            title={t("add.event")}
            icon="calendar-plus"
            variant="secondary"
            onPress={() => {
              close();
              addEvent(day!);
            }}
          />
          <Button
            title={t("add.regular")}
            icon="calendar-sync-outline"
            variant="secondary"
            onPress={() => {
              close();
              addEvent(day!, true);
            }}
          />
        </View>
      </AppSheet>
    </View>
  );
}

export default withSkeleton(CalendarScreen, { title: "nav.calendar", left: "menu", shape: "cards" });
