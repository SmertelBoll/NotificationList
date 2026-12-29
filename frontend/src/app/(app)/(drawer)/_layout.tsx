import { Drawer } from "expo-router/drawer";
import { useTheme } from "@/theme/ThemeProvider";
import { DrawerContent } from "@/components/DrawerContent";

// Top-level screens with the side menu (spec screen 3). Each screen draws its own header (ScreenHeader).
export default function DrawerLayout() {
  const { colors } = useTheme();
  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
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
