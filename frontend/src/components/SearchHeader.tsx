import { useState, type ComponentProps, type ReactNode } from "react";
import { ScrollView } from "react-native";
import { useI18n } from "@/i18n/I18nProvider";
import { spacing } from "@/theme/tokens";
import { usePagePadding, useWide } from "@/utils/useWide";
import { HeaderSearchInput, SearchBox } from "./HeaderSearchInput";
import { IconButton } from "./IconButton";
import { ScreenHeader } from "./ScreenHeader";

type Props = {
  title: string;
  query: string;
  onQuery: (query: string) => void;
  // Chips under the title.
  filters?: ReactNode;
  action?: ComponentProps<typeof ScreenHeader>["action"];
};

// The header of a list: the magnifier turns the title into a search field. On a computer the field is always there.
export function SearchHeader({ title, query, onQuery, filters, action }: Props) {
  const { t } = useI18n();
  const [searching, setSearching] = useState(false);
  const wide = useWide();
  const padding = usePagePadding();
  return (
    <ScreenHeader
      title={title}
      action={action}
      center={!wide && searching ? <HeaderSearchInput value={query} onChangeText={onQuery} placeholder={t("common.search")} /> : undefined}
      right={
        wide ? (
          <SearchBox value={query} onChangeText={onQuery} placeholder={t("common.search")} />
        ) : (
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
        )
      }
    >
      {filters && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: padding, paddingVertical: spacing.xs }}>
          {filters}
        </ScrollView>
      )}
    </ScreenHeader>
  );
}
