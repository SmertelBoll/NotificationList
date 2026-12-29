import { View } from "react-native";
import { fonts } from "@/theme/tokens";
import { AppText } from "./AppText";
import { contrastOn } from "./IconCircle";

// The first letter on a colored shape: round for a person, a rounded square for an event.
export function InitialCircle({ letter, color, size = 44, square }: { letter: string; color: string; size?: number; square?: boolean }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: square ? size * 0.28 : size / 2, backgroundColor: color, alignItems: "center", justifyContent: "center" }}
    >
      <AppText
        color={contrastOn(color)}
        allowFontScaling={false}
        style={{ fontFamily: fonts.semibold, fontSize: size * 0.5, lineHeight: size * 0.64, includeFontPadding: false, textAlign: "center" }}
      >
        {letter}
      </AppText>
    </View>
  );
}
