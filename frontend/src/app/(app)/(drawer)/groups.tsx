import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useCollection } from "@/data/hooks";
import { moveGroup } from "@/data/groups";
import { useSettings, useSortedGroups } from "@/data/look";
import { reportWriteError, saveEntities } from "@/data/store";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { usePlanName } from "@/utils/useOccasionText";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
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
  const planName = usePlanName();
  const { birthdayReminder } = useSettings();
  const groups = useSortedGroups();
  const people = useCollection("people");

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { groupId } of people) if (groupId) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
    return groups.map((group) => ({ group, count: counts.get(group.id) ?? 0 }));
  }, [groups, people]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.groups")} />
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: bottomSpace }}>
        {rows.length === 0 && <EmptyState icon="account-group-outline" title={t("groups.empty")} hint={t("groups.emptyHint")} />}
        <ReorderList
          items={rows}
          keyOf={(row) => row.group.id}
          rowHeight={ROW_HEIGHT}
          handleLabel={t("groups.move")}
          onMove={(from, to) => saveEntities("groups", moveGroup(groups, from, to)).catch(reportWriteError)}
          renderRow={({ group, count }, picked) => (
            <ListRow
              icon={group.icon}
              color={group.color}
              title={group.name}
              note={planName(group.reminder ?? birthdayReminder)}
              value={String(count)}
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

export default withSkeleton(GroupsScreen, { title: "nav.groups", left: "menu", shape: "list" });
