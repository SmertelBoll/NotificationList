import type { ReactNode } from "react";
import { View } from "react-native";
import { spacing } from "@/theme/tokens";
import { useWide } from "@/utils/useWide";

// A form's two halves: side by side on a computer, one under the other on a phone.
export function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  const wide = useWide();
  const half = { flex: wide ? 1 : undefined, minWidth: 0, gap: spacing.lg } as const;
  return (
    <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? spacing.xl : spacing.lg }}>
      <View style={half}>{left}</View>
      <View style={half}>{right}</View>
    </View>
  );
}
