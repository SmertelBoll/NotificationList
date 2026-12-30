import { View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { IconName } from "@/constants/appearance";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { AppText } from "./AppText";

export function EmptyState({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: spacing.sm, padding: spacing.xl }}>
      <MaterialCommunityIcons name={icon} size={56} color={colors.textSecondary} />
      <AppText variant="heading" style={{ textAlign: "center" }}>
        {title}
      </AppText>
      {hint && (
        <AppText secondary style={{ textAlign: "center" }}>
          {hint}
        </AppText>
      )}
    </View>
  );
}
