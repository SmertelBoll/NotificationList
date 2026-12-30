import { Pressable, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { isHot } from "@/utils/useWide";
import { AppText } from "./AppText";

// A small choice in a row of them: groups, days of a reminder. `dot`: the group's color.
export function Chip({ label, active, onPress, dot, role = "radio" }: { label: string; active: boolean; onPress: () => void; dot?: string; role?: "radio" | "checkbox" | "button" }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      aria-checked={role === "button" ? undefined : active}
      style={(state) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: active ? colors.accent : isHot(state) ? colors.selected : colors.tonal,
      })}
    >
      {dot && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: dot }} />}
      <AppText variant="label" color={active ? colors.onAccent : colors.text} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}
