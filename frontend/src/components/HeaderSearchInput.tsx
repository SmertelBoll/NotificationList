import { TextInput, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fontSize, fonts, radius, spacing } from "@/theme/tokens";
import { NO_LIGATURES } from "./AppText";
import { IconButton } from "./IconButton";

type Props = { value: string; onChangeText: (text: string) => void; placeholder: string };

// The header turned into a search field (spec 2.9 ScreenHeader "search mode", screen 11).
export function HeaderSearchInput({ value, onChangeText, placeholder }: Props) {
  const { colors } = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textSecondary}
      autoFocus
      returnKeyType="search"
      style={{
        alignSelf: "stretch",
        color: colors.text,
        fontFamily: fonts.regular,
        fontSize: fontSize.body,
        fontVariant: NO_LIGATURES,
        paddingVertical: spacing.xs,
        borderBottomWidth: 2,
        borderBottomColor: colors.mark,
      }}
    />
  );
}

// The same as a field of its own, in a computer's header.
export function SearchBox({ value, onChangeText, placeholder }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  // In a narrow window it gives way, not the title.
  return (
    <View style={{ flexDirection: "row", alignItems: "center", width: 280, minWidth: 110, flexShrink: 1, height: 48, marginHorizontal: spacing.sm, paddingLeft: spacing.md, paddingRight: 4, gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <MaterialCommunityIcons name="magnify" size={22} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        style={{ flex: 1, minWidth: 0, height: 48, color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, fontVariant: NO_LIGATURES, outlineWidth: 0 }}
      />
      {value !== "" && <IconButton plain icon="close" label={t("common.close")} onPress={() => onChangeText("")} />}
    </View>
  );
}
