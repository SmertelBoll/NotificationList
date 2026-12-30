import { useCallback, type ComponentProps, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useI18n } from "@/i18n/I18nProvider";
import { paintTop } from "@/theme/browserTheme";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useWide } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Button } from "./Button";

type Props = {
  title?: string;
  // Replaces the title, e.g. Home's account selector.
  center?: ReactNode;
  // "menu" opens the side drawer (top-level screens), "back" leaves the screen (forms and nested screens).
  left?: "menu" | "back" | "none";
  // Replaces the default back action, e.g. to ask "leave without saving?" first.
  onBack?: () => void;
  right?: ReactNode;
  // The screen's main button ("+", "Save"). Here on a computer only: a phone has it at the bottom, Fab or BottomActionButton.
  action?: ComponentProps<typeof Button>;
  // Extra rows under the title row, e.g. a search field.
  children?: ReactNode;
};

// With a centered block (Transactions, Home) both sides get this same width, so the block sits in the middle of the
// screen even with one button on the left and two on the right. Fits two header icons.
const SIDE = 80;

// One header for every screen (spec 2.9): rounded bottom corners, safe-area aware.
export function ScreenHeader({ title, center, left: button = "menu", onBack, right, action, children }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  // The menu is always open there.
  const wide = useWide();
  const left = wide && button === "menu" ? "none" : button;

  // On a computer the header is part of the page, not a bar over it.
  const background = wide ? colors.background : colors.surface;
  useFocusEffect(useCallback(() => paintTop(background), [background]));

  const onLeft = () => {
    if (left === "menu") navigation.dispatch({ type: "OPEN_DRAWER" });
    else if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    // Opened by its address or from a notification.
    else router.replace("/");
  };

  return (
    <View
      style={{
        backgroundColor: background,
        paddingTop: insets.top + (wide ? spacing.md : spacing.sm),
        paddingBottom: spacing.sm,
        borderBottomLeftRadius: radius.lg,
        borderBottomRightRadius: radius.lg,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: wide ? spacing.md : spacing.sm }}>
        <View style={center ? { width: SIDE, flexDirection: "row" } : undefined}>
        {left !== "none" && (
          <Pressable
            onPress={onLeft}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t(left === "menu" ? "nav.openMenu" : "common.back")}
            style={{ padding: spacing.sm }}
          >
            <MaterialCommunityIcons name={left === "menu" ? "menu" : "arrow-left"} size={26} color={colors.text} />
          </Pressable>
        )}
        </View>
        {center ? (
          <View style={{ flex: 1, alignItems: "center" }}>{center}</View>
        ) : (
          <AppText variant="title" numberOfLines={1} style={[{ flex: 1, marginHorizontal: spacing.sm }, wide && { flexGrow: 1, flexShrink: 0, flexBasis: "auto", fontSize: 28, lineHeight: 36 }]}>
            {title}
          </AppText>
        )}
        {center ? <View style={{ width: SIDE, flexDirection: "row", justifyContent: "flex-end" }}>{right}</View> : right}
        {wide && action && <Button {...action} style={{ marginHorizontal: spacing.sm }} />}
      </View>
      {children}
    </View>
  );
}
