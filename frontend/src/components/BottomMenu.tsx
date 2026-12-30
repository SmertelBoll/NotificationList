import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { IconName } from "@/constants/appearance";
import { useI18n } from "@/i18n/I18nProvider";
import { applyBrowserBottom } from "@/theme/browserTheme";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "./AppText";

// The three main screens; the rest (groups, archive) are in the side menu.
const ITEMS: { href: "/" | "/calendar" | "/profile"; label: string; icon: IconName; activeIcon: IconName }[] = [
  { href: "/", label: "nav.birthdays", icon: "cake-variant-outline", activeIcon: "cake-variant" },
  { href: "/calendar", label: "nav.calendar", icon: "calendar-month-outline", activeIcon: "calendar-month" },
  { href: "/profile", label: "nav.profile", icon: "account-circle-outline", activeIcon: "account-circle" },
];
const SCREENS = ["/", "/calendar", "/profile", "/groups", "/archive"];

// At the bottom of the main screens on a phone.
export function BottomMenu() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const path = usePathname();

  // The phone's own bar under the menu takes the menu's color where the browser lets it (forms have no menu).
  const onTop = SCREENS.includes(path);
  useEffect(() => {
    applyBrowserBottom(onTop ? colors.surface : null, colors.background);
    return () => applyBrowserBottom(null, colors.background);
  }, [onTop, colors]);

  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: "row", backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.selected, paddingTop: 6, paddingBottom: insets.bottom + 6, paddingHorizontal: spacing.sm }}
    >
      {ITEMS.map(({ href, label, icon, activeIcon }) => {
        const active = path === href;
        return (
          <Pressable
            key={href}
            onPress={() => router.navigate(href)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(label)}
            style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 2 }}
          >
            {({ pressed }) => (
              <>
                <View style={{ paddingHorizontal: 18, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: active ? colors.accent : pressed ? colors.selected : "transparent" }}>
                  <MaterialCommunityIcons name={active ? activeIcon : icon} size={24} color={active ? colors.onAccent : colors.text} />
                </View>
                <AppText variant="caption" allowFontScaling={false} numberOfLines={1} color={active ? colors.text : colors.textSecondary} style={{ fontSize: 12 }}>
                  {t(label)}
                </AppText>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
