import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useCollection } from "@/data/hooks";
import { initialOf } from "@/data/birthdays";
import { moveGroup } from "@/data/groups";
import { personColor, useGroupMap, useSettings, useSortedGroups } from "@/data/look";
import type { Group, Person } from "@/data/types";
import { reportWriteError, saveEntities } from "@/data/store";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { usePlanName } from "@/utils/useOccasionText";
import { usePagePadding, useWide } from "@/utils/useWide";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { InitialCircle } from "@/components/InitialCircle";
import { ListRow } from "@/components/ListRow";
import { HANDLE_WIDTH, ReorderList } from "@/components/ReorderList";
import { ScreenHeader } from "@/components/ScreenHeader";
import { withSkeleton } from "@/components/withSkeleton";

// As high as a row with a name and a note.
const ROW_HEIGHT = 64;

const open = (id: string) => router.push({ pathname: "/group/[id]", params: { id } });

// Groups of people, each with its color and reminder type; the number is how many people are in it. Their order
// here is their order everywhere.
function GroupsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const bottomSpace = useBottomSpace();
  const padding = usePagePadding();
  const wide = useWide();
  const planName = usePlanName();
  const { birthdayReminder } = useSettings();
  const groups = useSortedGroups();
  const people = useCollection("people");
  const groupMap = useGroupMap();

  const rows = useMemo(() => {
    const members = Map.groupBy(people, (person) => person.groupId);
    return groups.map((group) => ({ group, members: members.get(group.id) ?? [] }));
  }, [groups, people]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.groups")} action={{ title: t("groups.add"), icon: "plus", onPress: () => open("new") }} />
      <ScrollView contentContainerStyle={{ padding, paddingBottom: bottomSpace }}>
        {rows.length === 0 && <EmptyState icon="account-group-outline" title={t("groups.empty")} hint={t("groups.emptyHint")} />}
        <ReorderList
          items={rows}
          keyOf={(row) => row.group.id}
          rowHeight={ROW_HEIGHT}
          handleLabel={t("groups.move")}
          onMove={(from, to) => saveEntities("groups", moveGroup(groups, from, to)).catch(reportWriteError)}
          renderRow={({ group, members }, picked) => (
            <ListRow
              icon={group.icon}
              color={group.color}
              title={group.name}
              note={planName(group.reminder ?? birthdayReminder)}
              value={String(members.length)}
              badges={wide && <Members people={members} groups={groupMap} />}
              picked={picked}
              endSpace={rows.length > 1 ? HANDLE_WIDTH : undefined}
              onPress={() => open(group.id)}
            />
          )}
        />
      </ScrollView>
      <Fab label={t("groups.add")} onPress={() => open("new")} />
    </View>
  );
}

const MAX_CIRCLES = 10;

// Who is in the group, where there is room for it.
function Members({ people, groups }: { people: Person[]; groups: Map<string, Group> }) {
  return (
    <View style={{ flexDirection: "row", gap: spacing.xs }}>
      {people.slice(0, MAX_CIRCLES).map((person) => (
        <InitialCircle key={person.id} size={30} letter={initialOf(person.name)} color={personColor(person, groups)} />
      ))}
    </View>
  );
}

export default withSkeleton(GroupsScreen, { title: "nav.groups", left: "menu", shape: "list" });
