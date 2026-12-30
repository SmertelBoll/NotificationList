import type { ComponentRef, RefObject } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, usePathname } from "expo-router";
import { DrawerContentScrollView, useDrawerStatus, type DrawerContentComponentProps } from "expo-router/drawer";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useBottomInset } from "@/utils/useBottomInset";
import { useMenuSwipe } from "@/utils/useMenuSwipe";
import { useSystemBack } from "@/utils/useSystemBack";
import { isHot, SIDEBAR_WIDTH } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Avatar } from "./Avatar";
import { SyncIndicator } from "./SyncIndicator";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

const ITEMS: { route: string; label: string; icon: Icon }[] = [
  { route: "index", label: "nav.birthdays", icon: "cake-variant-outline" },
  { route: "reminders", label: "nav.reminders", icon: "bell-outline" },
  { route: "calendar", label: "nav.calendar", icon: "calendar-month-outline" },
  { route: "people", label: "nav.people", icon: "account-multiple-outline" },
  { route: "groups", label: "nav.groups", icon: "account-group-outline" },
  { route: "archive", label: "nav.archive", icon: "archive-outline" },
  { route: "profile", label: "nav.profile", icon: "account-circle-outline" },
];

// Slides out over the screen on a phone: by the button or by a swipe over `swipeArea`.
export function DrawerContent({ state, navigation, swipeArea }: DrawerContentComponentProps & { swipeArea: RefObject<ComponentRef<typeof View> | null> }) {
  const open = useDrawerStatus() === "open";
  useSystemBack(open, navigation.closeDrawer);
  useMenuSwipe(swipeArea, open, navigation.openDrawer, navigation.closeDrawer);
  const go = (route: string) => {
    navigation.navigate(route);
    navigation.closeDrawer();
  };
  return <SideMenu current={state.routes[state.index]?.name} go={go} />;
}

const PATHS = { index: "/", reminders: "/reminders", calendar: "/calendar", people: "/people", groups: "/groups", archive: "/archive", profile: "/profile" } as const;

// Always there on a computer, next to every screen.
export function Sidebar() {
  const { colors } = useTheme();
  const path = usePathname();
  const current = Object.entries(PATHS).find(([, href]) => href === path)?.[0];
  return (
    <View style={{ width: SIDEBAR_WIDTH, borderRightWidth: 1, borderRightColor: colors.selected }}>
      {/* Closes a form that may be open on top; it asks about unsaved changes itself. */}
      <SideMenu current={current} go={(route) => router.dismissTo(PATHS[route as keyof typeof PATHS])} />
    </View>
  );
}

function SideMenu({ current, go }: { current: string | undefined; go: (route: string) => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = useBottomInset();

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Pressable
        onPress={() => go("profile")}
        accessibilityRole="button"
        accessibilityLabel={t("nav.profile")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: spacing.lg,
          paddingHorizontal: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.selected,
        }}
      >
        <Avatar icon={user?.avatar.icon} color={user?.avatar.color} size={56} />
        <View style={{ flex: 1 }}>
          <AppText variant="heading" numberOfLines={1}>
            {user?.name}
          </AppText>
          <AppText variant="caption" secondary numberOfLines={1}>
            {user?.email}
          </AppText>
        </View>
      </Pressable>

      <DrawerContentScrollView contentContainerStyle={{ paddingTop: spacing.sm }}>
        {ITEMS.map((item) => {
          const active = item.route === current;
          return (
            <Pressable
              key={item.route}
              onPress={() => go(item.route)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={(state) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
                marginHorizontal: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: active ? colors.accent : isHot(state) ? colors.selected : "transparent",
              })}
            >
              <MaterialCommunityIcons name={item.icon} size={24} color={active ? colors.onAccent : colors.text} />
              <AppText color={active ? colors.onAccent : colors.text}>{t(item.label)}</AppText>
            </Pressable>
          );
        })}
      </DrawerContentScrollView>

      <View style={{ paddingBottom: bottomInset, borderTopWidth: 1, borderTopColor: colors.selected }}>
        <SyncIndicator />
      </View>
    </View>
  );
}
