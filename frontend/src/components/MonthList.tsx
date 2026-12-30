import type { ReactElement } from "react";
import { FlatList, View } from "react-native";
import type { MonthBlock } from "@/data/birthdays";
import { useGroupMap } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatMonthTitle } from "@/utils/dates";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { useColumns, usePagePadding, useWide } from "@/utils/useWide";
import { AppText } from "./AppText";
import { OccasionRow } from "./OccasionRow";

// Birthdays or events, a block per month: under one another on a phone, cards side by side on a computer.
export function MonthList({ months, today, empty, onEndReached }: { months: MonthBlock[]; today: string; empty: ReactElement; onEndReached?: () => void }) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const bottomSpace = useBottomSpace();
  const groups = useGroupMap();
  const wide = useWide();
  const padding = usePagePadding();
  const { columns, width } = useColumns();
  const gap = wide ? spacing.md : spacing.lg;

  return (
    <FlatList
      // Another number of columns is another list.
      key={columns}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap } : undefined}
      data={months}
      keyExtractor={(month) => month.key}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding, gap, paddingBottom: bottomSpace }}
      onEndReachedThreshold={1}
      onEndReached={onEndReached}
      ListEmptyComponent={empty}
      renderItem={({ item: month }) => (
        <View style={wide ? { width, gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface } : { width, gap: spacing.sm }}>
          <AppText variant="heading" accessibilityRole="header" style={wide && { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
            {formatMonthTitle(month.year, month.month, lang)}
          </AppText>
          {month.items.map((item) => (
            <OccasionRow key={item.key} item={item} today={today} groups={groups} />
          ))}
        </View>
      )}
    />
  );
}
