import { useMemo } from "react";
import { FlatList, Pressable, View } from "react-native";
import { initialOf } from "@/data/birthdays";
import { personColor, useGroupMap } from "@/data/look";
import type { Group, Person } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayMonth } from "@/utils/dates";
import { addPerson } from "@/utils/useAddOccasion";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { usePeopleFilter } from "@/utils/usePeopleFilter";
import { AppText } from "@/components/AppText";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { InitialCircle } from "@/components/InitialCircle";
import { openPerson } from "@/components/OccasionRow";
import { SearchHeader } from "@/components/SearchHeader";
import { withSkeleton } from "@/components/withSkeleton";

// Everyone whose birthday is saved, once each and by name; the Birthdays list goes by date.
function PeopleScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const bottomSpace = useBottomSpace();
  const groups = useGroupMap();
  const { found, chips, query, setQuery, nobody } = usePeopleFilter();
  const people = useMemo(() => [...found].sort((a, b) => a.name.localeCompare(b.name, lang)), [found, lang]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SearchHeader title={people.length ? `${t("nav.people")} (${people.length})` : t("nav.people")} query={query} onQuery={setQuery} filters={chips} />
      <FlatList
        data={people}
        keyExtractor={(person) => person.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: bottomSpace }}
        ListEmptyComponent={
          nobody ? <EmptyState icon="account-multiple-outline" title={t("people.empty")} hint={t("birthdays.emptyHint")} /> : <EmptyState icon="magnify" title={t("common.nothingFound")} />
        }
        renderItem={({ item }) => <PersonRow person={item} groups={groups} />}
      />
      <Fab label={t("person.add")} onPress={() => addPerson()} />
    </View>
  );
}

function PersonRow({ person, groups }: { person: Person; groups: Map<string, Group> }) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const group = person.groupId ? groups.get(person.groupId) : undefined;
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <Pressable
      onPress={() => openPerson(person.id)}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 64,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: pressed ? colors.selected : colors.surface,
      })}
    >
      <InitialCircle letter={initialOf(person.name)} color={personColor(person, groups)} />
      <View style={{ flex: 1 }}>
        <AppText variant="heading" numberOfLines={1}>
          {person.name}
        </AppText>
        {group && (
          <AppText variant="caption" secondary numberOfLines={1}>
            {group.name}
          </AppText>
        )}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {/* A leap year, so that 29 February stays itself. */}
        <AppText variant="label">{formatDayMonth(`2000-${pad(person.month)}-${pad(person.day)}`, lang)}</AppText>
        {person.year !== null && (
          <AppText variant="caption" secondary>
            {person.year}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

export default withSkeleton(PeopleScreen, { title: "nav.people", left: "menu", shape: "list" });
