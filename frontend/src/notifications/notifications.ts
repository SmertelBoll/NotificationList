import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

// Local notifications: scheduled on the device ahead of time, so they come without the internet and with the app
// closed. They are rebuilt whenever people, groups, events or settings change and every time the app opens.

const CHANNEL = "reminders";
// iOS keeps only 64 per app; Android takes up to 500 alarms, which covers about a year ahead for most lists.
export const MAX_SCHEDULED = Platform.OS === "ios" ? 60 : 300;
const supported = Platform.OS !== "web";

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

// Android 13+ only shows the permission prompt once the app has a notification channel, so it's created first.
// Every field is given a value: some native builds (Expo Go) fail while sending the new channel back to JS when one
// of them is empty, after the channel already exists. Such a failure is therefore not a reason to stop.
let channelReady = false;
const ensureChannel = async () => {
  if (Platform.OS !== "android" || channelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Reminders",
      description: "Birthdays and events",
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      enableVibrate: true,
    });
  } catch (error) {
    console.warn("notification channel:", error instanceof Error ? error.message : error);
  }
  channelReady = true;
};

export const notificationsAllowed = async () => {
  if (!supported) return false;
  return (await Notifications.getPermissionsAsync()).granted;
};

// Asks once when the user turns a notification on. False: the system said no.
export const requestNotificationPermission = async () => {
  if (!supported) return false;
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
};

// Calls `open` with the screen of a notification the user tapped: now, and the one that launched the app if it was
// closed. Returns the unsubscribe function.
export const onNotificationOpened = (open: (url: string) => void) => {
  if (!supported) return () => {};
  const urlOf = (response: Notifications.NotificationResponse | null) => {
    const url = response?.notification.request.content.data?.url;
    return typeof url === "string" ? url : null;
  };
  const launched = urlOf(Notifications.getLastNotificationResponse());
  if (launched) {
    open(launched);
    Notifications.clearLastNotificationResponse();
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const url = urlOf(response);
    if (url) open(url);
  });
  return () => subscription.remove();
};

// Each has a stable id (whose, which date, how many days before), so a rebuild replaces it instead of adding another.
// url: the screen a tap opens.
export type PlannedNotification = { id: string; when: number; title: string; body: string; url: string };

let timer: ReturnType<typeof setTimeout> | null = null;
let tail: Promise<unknown> = Promise.resolve();

// One rebuild at a time, in order.
const enqueue = (work: () => Promise<void>) => {
  tail = tail.then(work).catch((error) => console.warn("notifications:", error));
};

// Debounced: a burst of changes (a sync, a save) leads to one rebuild.
export const rescheduleNotifications = (planned: PlannedNotification[]) => {
  if (!supported) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => enqueue(() => rebuild(planned)), 800);
};

// Signing out: the next person on this phone shouldn't get these.
export const cancelAllReminders = () => {
  if (!supported) return;
  if (timer) clearTimeout(timer);
  enqueue(() => Notifications.cancelAllScheduledNotificationsAsync());
};

export const sendTestNotification = async (title: string, body: string) => {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: { channelId: CHANNEL } });
};

const rebuild = async (planned: PlannedNotification[]) => {
  if (!(await notificationsAllowed())) return;
  await ensureChannel();
  const now = Date.now();
  const wanted = new Map(planned.filter((item) => item.when > now).map((item) => [item.id, item]));

  // What is already scheduled just as wanted stays untouched; the rest of the future ones go. One whose time has come
  // stays too: Android may deliver it a little late, and removing it then would lose it.
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    const when = Number(content.data?.when);
    const item = wanted.get(identifier);
    if (item && item.when === when && item.title === content.title && item.body === content.body) wanted.delete(identifier);
    else if (!(when <= now)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  for (const { id, when, title, body, url } of wanted.values()) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, data: { when, url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
};
