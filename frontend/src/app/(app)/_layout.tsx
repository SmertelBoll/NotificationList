import { View } from "react-native";
import { Stack } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { DataProvider } from "@/data/DataProvider";
import { ReminderRunner } from "@/notifications/ReminderRunner";
import { BlockingOverlay } from "@/components/BlockingOverlay";
import { Sidebar } from "@/components/DrawerContent";
import { COLUMN_WIDTH, useWide } from "@/utils/useWide";
import { useTheme } from "@/theme/ThemeProvider";

// Signed-in part of the app: the local data layer around everything. The drawer screens sit at the bottom of this
// stack; on a computer the menu stands beside it. Forms (person, event, group) open on top of them with a back arrow.
export default function AppLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const wide = useWide();
  if (!user) return null;

  return (
    <DataProvider user={user}>
      <ReminderRunner />
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.background }}>
        {wide && <Sidebar />}
        <View style={{ flex: 1, alignItems: "center" }}>
          {/* What waits outside the screen (the closed menu, a screen sliding in) must not show beside the column. */}
          <View style={{ flex: 1, width: "100%", maxWidth: wide ? COLUMN_WIDTH : undefined, overflow: "hidden" }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
              <Stack.Screen name="(drawer)" />
            </Stack>
          </View>
        </View>
      </View>
      <BlockingOverlay />
    </DataProvider>
  );
}
