import { useMemo } from "react";
import { FlatList, View } from "react-native";
import { router } from "expo-router";
import { useCollection } from "@/data/hooks";
import { useSettings } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { usePlanName } from "@/utils/useOccasionText";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { ListRow } from "@/components/ListRow";
import { ScreenHeader } from "@/components/ScreenHeader";
import { withSkeleton } from "@/components/withSkeleton";

const open = (id: string) => router.push({ pathname: "/group/[id]", params: { id } });

// Groups of people, each with its color and reminder type; the number is how many people are in it.
function GroupsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const bottomSpace = useBottomSpace();
  const planName = usePlanName();
  const { birthdayReminder } = useSettings();
  const groups = useCollection("groups");
  const people = useCollection("people");

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { groupId } of people) if (groupId) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
    return groups.map((group) => ({ group, count: counts.get(group.id) ?? 0 })).sort((a, b) => a.group.name.localeCompare(b.group.name));
  }, [groups, people]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.groups")} />
      <FlatList
        data={rows}
        keyExtractor={(row) => row.group.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: bottomSpace }}
        ListEmptyComponent={<EmptyState icon="account-group-outline" title={t("groups.empty")} hint={t("groups.emptyHint")} />}
        renderItem={({ item: { group, count } }) => (
          <ListRow icon={group.icon} color={group.color} title={group.name} note={planName(group.reminder ?? birthdayReminder)} value={String(count)} onPress={() => open(group.id)} />
        )}
      />
      <Fab label={t("groups.add")} onPress={() => open("new")} />
    </View>
  );
}

export default withSkeleton(GroupsScreen, { title: "nav.groups", left: "menu", shape: "list" });
