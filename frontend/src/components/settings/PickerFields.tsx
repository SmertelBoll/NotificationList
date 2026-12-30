import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";
import { useDialog } from "../AppDialog";

// The box of a settings field: label above, the value inside, a chevron.
export function FieldBox({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          minHeight: 48,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: colors.selected,
          backgroundColor: pressed ? colors.selected : colors.surface,
        })}
      >
        {children}
        <MaterialCommunityIcons name="chevron-down" size={22} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

// A few fixed options (the days of the week): a dialog instead of a searchable list.
export function ChoiceField({
  label,
  value,
  options,
  onChange,
  placeholder = "",
  columns,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
  // Many short options: a grid.
  columns?: number;
}) {
  const dialog = useDialog();
  const current = options.find((option) => option.value === value);
  const open = async () => {
    const picked = await dialog.choose({ title: label, options, selected: value, columns });
    if (picked !== null) onChange(picked);
  };
  return (
    <FieldBox label={label} onPress={open}>
      <AppText style={{ flex: 1, textTransform: "capitalize" }} secondary={!current} numberOfLines={1}>
        {current?.label ?? placeholder}
      </AppText>
    </FieldBox>
  );
}
