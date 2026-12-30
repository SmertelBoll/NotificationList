import type { PlannedNotification } from "./notifications";
import { dropBrowserSubscription } from "./push";

// In the browser reminders come from the server (push.ts); nothing is scheduled on the device.
export type { PlannedNotification };
export const MAX_SCHEDULED = 0;
export const notificationsAllowed = async () => false;
export const requestNotificationPermission = async () => false;
export const onNotificationOpened = (_open: (url: string) => void) => () => {};
export const rescheduleNotifications = (_planned: PlannedNotification[]) => {};
export const sendTestNotification = async (_title: string, _body: string) => {};
// Signing out: the next person in this browser shouldn't get these.
export const cancelAllReminders = () => {
  dropBrowserSubscription();
};
