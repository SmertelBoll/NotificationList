import { ApiError, api } from "@/api/client";
import { getDeviceInfo } from "@/auth/device";
import { storage } from "@/storage/storage";

// Reminders on the website (Web Push): the browser gives an address where the server can send them, and shows them
// even when the site is closed (public/sw.js). Used by the *.web.tsx files only.

// needsInstall: an iPhone or iPad allows this only to a site on the home screen.
export type PushState = "unsupported" | "needsInstall" | "blocked" | "off" | "on";

// Whose reminders this browser shows. Kept after signing out, so signing in again brings them back without a question.
const OWNER_KEY = "push.owner";

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const onHomeScreen = () => (navigator as { standalone?: boolean }).standalone === true || window.matchMedia("(display-mode: standalone)").matches;
const isSupported = () => !__DEV__ && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const getPushState = async (userId: string): Promise<PushState> => {
  if (!isSupported()) return isApple() && !onHomeScreen() ? "needsInstall" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted" || (await storage.get(OWNER_KEY)) !== userId) return "off";
  return (await currentSubscription()) ? "on" : "off";
};

const currentSubscription = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;

const toBytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
const sameKey = (subscription: PushSubscription, key: Uint8Array) => {
  const own = subscription.options.applicationServerKey;
  return own !== null && String(new Uint8Array(own)) === String(key);
};

// The browser didn't get an address from its push service (Google's on Android). Nothing the server could know about.
export class PushRefusedError extends Error {}

const ATTEMPTS = 3;
const PAUSE_MS = 1500;

// On phones the push service often fails once and works a moment later.
const newSubscription = async (pushManager: PushManager, applicationServerKey: Uint8Array<ArrayBuffer>) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    } catch (error) {
      const { name, message } = error as Error;
      if (attempt === ATTEMPTS) throw new PushRefusedError(`${name}: ${message}`);
      // A half-made one, or one for other keys, would stand in the way.
      await pushManager.getSubscription().then((old) => old?.unsubscribe()).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS * attempt));
    }
  }
};

const subscribe = async (userId: string, fresh: boolean) => {
  const { publicKey } = await api.get<{ publicKey: string }>("/push/key");
  const key = toBytes(publicKey);
  const { pushManager } = await navigator.serviceWorker.ready;
  let subscription = await pushManager.getSubscription();
  // Made for other server keys, or no longer accepted by the push service.
  if (subscription && (fresh || !sameKey(subscription, key))) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await newSubscription(pushManager, key);
  const { endpoint, keys } = subscription.toJSON();
  const { deviceId } = await getDeviceInfo();
  await api.put("/push/subscription", { deviceId, endpoint, keys, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  await storage.set(OWNER_KEY, userId);
};

// Must be called straight from a press: browsers show their question only then.
export const enablePush = async (userId: string): Promise<PushState> => {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  await subscribe(userId, false);
  return "on";
};

export const disablePush = async () => {
  await storage.remove(OWNER_KEY);
  // Enough by itself: what the server still sends goes nowhere, and it forgets the address.
  await dropBrowserSubscription();
  const { deviceId } = await getDeviceInfo();
  api.del(`/push/subscription/${encodeURIComponent(deviceId)}`).catch(() => {});
};

export const dropBrowserSubscription = async () => {
  if (!isSupported()) return;
  await currentSubscription()
    .then((subscription) => subscription?.unsubscribe())
    .catch(() => {});
};

// On every start of the site: the browser may have changed the address, the user the time zone.
export const renewPush = async (userId: string) => {
  if (!isSupported() || Notification.permission !== "granted" || (await storage.get(OWNER_KEY)) !== userId) return;
  await subscribe(userId, false);
};

export const sendTestPush = async (userId: string) => {
  const { deviceId } = await getDeviceInfo();
  const send = () => api.post("/push/test", { deviceId });
  try {
    await send();
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "push.notSubscribed") throw error;
    await subscribe(userId, true);
    await send();
  }
};

// Calls `open` with the screen of a notification pressed while the site is open.
export const onPushOpened = (open: (url: string) => void) => {
  const listen = (event: MessageEvent) => {
    if (event.data?.type === "open" && typeof event.data.url === "string") open(event.data.url);
  };
  navigator.serviceWorker?.addEventListener("message", listen);
  return () => navigator.serviceWorker?.removeEventListener("message", listen);
};
