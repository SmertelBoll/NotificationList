import { useEffect } from "react";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n/I18nProvider";
import { hasUnsaved } from "@/utils/unsaved.web";

const CHECK_EVERY_MS = 30 * 60 * 1000;
const LONG_AWAY_MS = 30 * 60 * 1000;

const scriptsOf = (page: Document) => [...page.querySelectorAll("script[src]")].map((script) => script.getAttribute("src")).join();

const newVersionOut = async () => {
  try {
    const response = await fetch("/", { cache: "no-store" });
    if (!response.ok) return false;
    const latest = scriptsOf(new DOMParser().parseFromString(await response.text(), "text/html"));
    return latest.includes("/_expo/") && latest !== scriptsOf(document);
  } catch {
    return false;
  }
};

// A page opened now is always the newest one (public/sw.js). This is for a page that stays open for days, as a site on
// the home screen does: back after a long time, it restarts by itself; otherwise the user is offered to.
export function SiteUpdates() {
  const toast = useToast();
  const { t } = useI18n();

  useEffect(() => {
    if (__DEV__) return;
    navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch((error) => console.warn("service worker:", error));
  }, []);

  useEffect(() => {
    if (__DEV__) return;
    let hiddenAt = 0;
    const check = async (away: number) => {
      if (!(await newVersionOut())) return;
      if (away > LONG_AWAY_MS && !hasUnsaved()) window.location.reload();
      else toast.show(t("update.ready"), { action: { label: t("update.reload"), onPress: () => window.location.reload() }, sticky: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else check(hiddenAt ? Date.now() - hiddenAt : 0);
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") check(0);
    }, CHECK_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(timer);
    };
  }, [toast, t]);

  return null;
}
