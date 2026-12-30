import type { ReactNode } from "react";
import { useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import type { IconName } from "@/constants/appearance";
import type { MonthBlock } from "@/data/birthdays";
import { useGroupMap } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { formatMonthTitle } from "@/utils/dates";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { AppText } from "./AppText";
import { EmptyState } from "./EmptyState";
import { Fab } from "./Fab";
import { HeaderSearchInput } from "./HeaderSearchInput";
import { IconButton } from "./IconButton";
import { OccasionRow } from "./OccasionRow";
import { ScreenHeader } from "./ScreenHeader";

type Props = {
  title: string;
  months: MonthBlock[];
  today: string;
  query: string;
  onQuery: (query: string) => void;
  // Chips under the title.
  filters?: ReactNode;
  // Shown when there is nothing at all; null when it's the search or a chip that found nothing.
  empty: { icon: IconName; title: string; hint: string } | null;
  addLabel: string;
  onAdd: () => void;
  onEndReached?: () => void;
};

// Birthdays and Reminders: what's ahead, a block per month, with search and "+".
export function UpcomingScreen({ title, months, today, query, onQuery, filters, empty, addLabel, onAdd, onEndReached }: Props) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const bottomSpace = useBottomSpace();
  const groups = useGroupMap();
  const [searching, setSearching] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={title}
        center={searching ? <HeaderSearchInput value={query} onChangeText={onQuery} placeholder={t("common.search")} /> : undefined}
        right={
          <IconButton
            plain
            size={44}
            icon={searching ? "close" : "magnify"}
            label={t(searching ? "common.close" : "common.search")}
            onPress={() => {
              setSearching(!searching);
              onQuery("");
            }}
          />
        }
      >
        {filters && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
            {filters}
          </ScrollView>
        )}
      </ScreenHeader>
      <FlatList
        data={months}
        keyExtractor={(month) => month.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.lg, paddingBottom: bottomSpace }}
        onEndReachedThreshold={1}
        onEndReached={onEndReached}
        ListEmptyComponent={empty ? <EmptyState {...empty} /> : <EmptyState icon="magnify" title={t("common.nothingFound")} />}
        renderItem={({ item: month }) => (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="heading" accessibilityRole="header">
              {formatMonthTitle(month.year, month.month, lang)}
            </AppText>
            {month.items.map((item) => (
              <OccasionRow key={item.key} item={item} today={today} groups={groups} />
            ))}
          </View>
        )}
      />
      <Fab label={addLabel} onPress={onAdd} />
    </View>
  );
}
