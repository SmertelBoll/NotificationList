import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing } from "@/theme/tokens";
import { useSaveKeys } from "@/utils/useSaveKeys";
import { useWide } from "@/utils/useWide";
import { Button } from "./Button";

type Props = React.ComponentProps<typeof Button>;

// Pinned to the bottom of the screen, independent of scrolling (spec 2.7). Content above it needs
// paddingBottom: useBottomSpace() so the last item stays reachable.
// On a computer it is a button in the header (ScreenHeader's `action`).
export function BottomActionButton(props: Props) {
  const insets = useSafeAreaInsets();
  useSaveKeys(props.onPress);
  const wide = useWide();
  if (wide) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: insets.bottom + spacing.md,
        alignItems: "center",
      }}
    >
      {/* Floats over the content, not inside a card: the one place a fully round button is kept. */}
      <Button {...props} style={[{ minWidth: 220, minHeight: 56, borderRadius: radius.pill }, props.style]} />
    </View>
  );
}
