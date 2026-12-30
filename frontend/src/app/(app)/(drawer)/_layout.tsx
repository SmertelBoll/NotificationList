import { Drawer } from "expo-router/drawer";
import { useTheme } from "@/theme/ThemeProvider";
import { useWide } from "@/utils/useWide";
import { DrawerContent } from "@/components/DrawerContent";

// Top-level screens with the side menu (spec screen 3). Each screen draws its own header (ScreenHeader).
export default function DrawerLayout() {
  const { colors } = useTheme();
  const wide = useWide();
  return (
    <Drawer
      drawerContent={(props) => (wide ? null : <DrawerContent {...props} />)}
      screenOptions={{
        headerShown: false,
        swipeEnabled: !wide,
        drawerStyle: { backgroundColor: colors.surface },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Drawer.Screen name="index" />
      <Drawer.Screen name="calendar" />
      <Drawer.Screen name="groups" />
      <Drawer.Screen name="archive" />
      <Drawer.Screen name="profile" />
    </Drawer>
  );
}
