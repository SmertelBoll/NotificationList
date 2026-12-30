import { useRef, type ComponentRef } from "react";
import { View } from "react-native";
import { Drawer } from "expo-router/drawer";
import { useTheme } from "@/theme/ThemeProvider";
import { AboveMenu } from "@/utils/useBottomInset";
import { useWide } from "@/utils/useWide";
import { BottomMenu } from "@/components/BottomMenu";
import { DrawerContent } from "@/components/DrawerContent";

// Top-level screens with the side menu (spec screen 3) and, on a phone, the main ones at the
// bottom. Each screen draws its own header (ScreenHeader).
export default function DrawerLayout() {
  const { colors } = useTheme();
  const wide = useWide();
  const area = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={area} style={{ flex: 1 }}>
      <AboveMenu.Provider value={!wide}>
        <Drawer
          drawerContent={(props) => (wide ? null : <DrawerContent {...props} swipeArea={area} />)}
          screenOptions={{
            headerShown: false,
            swipeEnabled: !wide,
            drawerStyle: { backgroundColor: colors.surface },
            sceneStyle: { backgroundColor: colors.background },
          }}
        >
          <Drawer.Screen name="index" />
          <Drawer.Screen name="reminders" />
          <Drawer.Screen name="calendar" />
          <Drawer.Screen name="people" />
          <Drawer.Screen name="groups" />
          <Drawer.Screen name="archive" />
          <Drawer.Screen name="profile" />
        </Drawer>
      </AboveMenu.Provider>
      {!wide && <BottomMenu />}
    </View>
  );
}
