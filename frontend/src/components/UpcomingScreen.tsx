import type { ReactNode } from "react";
import { View } from "react-native";
import type { IconName } from "@/constants/appearance";
import type { MonthBlock } from "@/data/birthdays";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { EmptyState } from "./EmptyState";
import { Fab } from "./Fab";
import { MonthList } from "./MonthList";
import { SearchHeader } from "./SearchHeader";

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
  // The same on a computer's button, when the label is too long for it.
  actionTitle?: string;
  onAdd: () => void;
  onEndReached?: () => void;
};

// Birthdays and Reminders: what's ahead, a block per month, with search and "+".
export function UpcomingScreen({ title, months, today, query, onQuery, filters, empty, addLabel, actionTitle, onAdd, onEndReached }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SearchHeader title={title} query={query} onQuery={onQuery} filters={filters} action={{ title: actionTitle ?? addLabel, icon: "plus", onPress: onAdd }} />
      <MonthList
        months={months}
        today={today}
        onEndReached={onEndReached}
        empty={empty ? <EmptyState {...empty} /> : <EmptyState icon="magnify" title={t("common.nothingFound")} />}
      />
      <Fab label={addLabel} onPress={onAdd} />
    </View>
  );
}
