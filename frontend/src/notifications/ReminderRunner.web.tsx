import { useEffect } from "react";
import { router, type Href } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { onPushOpened, renewPush } from "./push";

// The website: the server sends the reminders. Here the browser's address is kept up to date, and a pressed notification
// opens its person or event.
export function ReminderRunner() {
  const { user } = useAuth();
  const userId = user?.id;

  useEffect(() => {
    if (userId) renewPush(userId).catch((error) => console.warn("push:", error));
  }, [userId]);
  useEffect(() => onPushOpened((url) => router.push(url as Href)), []);

  return null;
}
