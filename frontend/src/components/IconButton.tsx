import { ActivityIndicator, Pressable } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { IconName } from "@/constants/appearance";
import { useTheme } from "@/theme/ThemeProvider";
import { isHot } from "@/utils/useWide";

// A small round button next to a value (balance details, calculator, convert, ±). It has its own darker
// background so it reads as something to tap, not as decoration.
export function IconButton({
  icon,
  label,
  onPress,
  size = 40,
  active,
  plain,
  loading,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  // Highlighted state, e.g. "−" switched on.
  active?: boolean;
  // No background of its own (header icons that sit side by side); shaded only while pressed.
  plain?: boolean;
  // Its work is under way: a spinner instead of the icon, and no second press.
  loading?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active === undefined ? undefined : { selected: active }}
      style={(state) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? colors.accent : isHot(state) ? colors.selected : plain ? "transparent" : colors.tonal,
      })}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.text} />
      ) : (
        <MaterialCommunityIcons name={icon} size={size * 0.55} color={active ? colors.onAccent : colors.text} />
      )}
    </Pressable>
  );
}
