import { useDeferredValue, useMemo, useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { isPast, upcomingMonths } from "@/data/birthdays";
import { nextDate } from "@/data/repeats";
import { useCollection } from "@/data/hooks";
import { useGroupMap, useSettings, useToday } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { formatMonthTitle } from "@/utils/dates";
import { useAddOccasion } from "@/utils/useAddOccasion";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { AppText } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { HeaderSearchInput } from "@/components/HeaderSearchInput";
import { IconButton } from "@/components/IconButton";
import { OccasionRow } from "@/components/OccasionRow";
import { ScreenHeader } from "@/components/ScreenHeader";
import { withSkeleton } from "@/components/withSkeleton";

// The list goes on as it's scrolled, a year at a time, this far ahead.
const MAX_YEARS = 10;

// Upcoming birthdays and events, a block per month: the further down, the later the date.
function BirthdaysScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const bottomSpace = useBottomSpace();
  const today = useToday();
  const { leapDay, showEvents } = useSettings();
  const people = useCollection("people");
  const events = useCollection("events");
  const groups = useCollection("groups");
  const groupMap = useGroupMap();
  const add = useAddOccasion();

  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [years, setYears] = useState(1);
  const needle = useDeferredValue(query.trim().toLocaleLowerCase());
  // A deleted group no longer filters.
  const groupId = picked && groupMap.has(picked) ? picked : null;
  // An event leaves the list at its time (the clock ticks twice a minute); a regular one moves to its next date.
  const current = events.filter((event) => !isPast(event, new Date())).map((event) => (event.repeat ? { ...event, date: nextDate(event, new Date()) } : event));
  const currentKey = current.map((event) => `${event.id}${event.date}`).join();

  const months = useMemo(() => {
    const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
    return upcomingMonths(
      people.filter((person) => (!groupId || person.groupId === groupId) && (matches(person.name) || matches(person.note))),
      groupId || !showEvents ? [] : current.filter((event) => matches(event.title) || matches(event.note)),
      today,
      years,
      leapDay
    );
    // `current` is a new array on every draw; its ids and the collection say when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, events, currentKey, groupId, showEvents, needle, today, years, leapDay]);

  const sortedGroups = useMemo(() => [...groups].sort((a, b) => a.name.localeCompare(b.name)), [groups]);
  const empty = people.length === 0 && current.length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={t("nav.birthdays")}
        center={searching ? <HeaderSearchInput value={query} onChangeText={setQuery} placeholder={t("common.search")} /> : undefined}
        right={
          <IconButton
            plain
            size={44}
            icon={searching ? "close" : "magnify"}
            label={t(searching ? "common.close" : "common.search")}
            onPress={() => {
              setSearching(!searching);
              setQuery("");
            }}
          />
        }
      >
        {sortedGroups.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
            <Chip label={t("birthdays.all")} active={!groupId} onPress={() => setPicked(null)} />
            {sortedGroups.map((group) => (
              <Chip key={group.id} label={group.name} dot={group.color} active={group.id === groupId} onPress={() => setPicked(group.id)} />
            ))}
          </ScrollView>
        )}
      </ScreenHeader>
      <FlatList
        data={months}
        keyExtractor={(month) => month.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.lg, paddingBottom: bottomSpace }}
        onEndReachedThreshold={1}
        onEndReached={() => setYears((value) => Math.min(value + 1, MAX_YEARS))}
        ListEmptyComponent={
          empty ? (
            <EmptyState icon="cake-variant-outline" title={t("birthdays.empty")} hint={t("birthdays.emptyHint")} />
          ) : (
            <EmptyState icon="magnify" title={t("common.nothingFound")} />
          )
        }
        renderItem={({ item: month }) => (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="heading" accessibilityRole="header">
              {formatMonthTitle(month.year, month.month, lang)}
            </AppText>
            {month.items.map((item) => (
              <OccasionRow key={item.key} item={item} today={today} groups={groupMap} />
            ))}
          </View>
        )}
      />
      <Fab label={t("add.title")} onPress={add} />
    </View>
  );
}

export default withSkeleton(BirthdaysScreen, { title: "nav.birthdays", left: "menu", shape: "list" });
