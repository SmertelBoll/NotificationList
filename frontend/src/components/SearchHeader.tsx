import { useState, type ReactNode } from "react";
import { ScrollView } from "react-native";
import { useI18n } from "@/i18n/I18nProvider";
import { spacing } from "@/theme/tokens";
import { HeaderSearchInput } from "./HeaderSearchInput";
import { IconButton } from "./IconButton";
import { ScreenHeader } from "./ScreenHeader";

type Props = {
  title: string;
  query: string;
  onQuery: (query: string) => void;
  // Chips under the title.
  filters?: ReactNode;
};

// The header of a list: the magnifier turns the title into a search field.
export function SearchHeader({ title, query, onQuery, filters }: Props) {
  const { t } = useI18n();
  const [searching, setSearching] = useState(false);
  return (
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
  );
}
