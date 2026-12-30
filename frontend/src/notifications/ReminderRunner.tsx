import { useEffect, useState } from "react";
import { router, type Href } from "expo-router";
import { AppState } from "react-native";
import { useCollection } from "@/data/hooks";
import { useSettings, useToday } from "@/data/look";
import { planReminders, type PlannedReminder } from "@/data/reminders";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDayMonth } from "@/utils/dates";
import { MAX_SCHEDULED, notificationsAllowed, onNotificationOpened, rescheduleNotifications } from "./notifications";

// Lives as long as the user is signed in: keeps the phone's scheduled notifications in line with the data, and opens
// the person or event of a tapped one.
export function ReminderRunner() {
  const { t, lang } = useI18n();
  const people = useCollection("people");
  const groups = useCollection("groups");
  const events = useCollection("events");
  const settings = useSettings();
  const today = useToday();
  // Permission can be given in the system settings, or right after a save: looked at again on every return to the app.
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const check = () => {
      notificationsAllowed().then(setAllowed).catch(() => {});
    };
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, [people, events]);

  useEffect(() => onNotificationOpened((url) => router.push(url as Href)), []);

  useEffect(() => {
    if (!allowed) return;
    const reminders = settings.notifications
      ? planReminders({ people, groups, events }, settings, { now: Date.now(), today, leapDay: settings.leapDay, limit: MAX_SCHEDULED })
      : [];

    const text = (item: PlannedReminder) => {
      // The group tells apart two people of the same name.
      const group = item.kind === "person" ? groups.find(({ id }) => id === item.person.groupId) : undefined;
      const name = item.kind === "event" ? item.event.title : group ? `${item.person.name} (${group.name})` : item.person.name;
      const left = item.daysLeft === null ? "Hour" : item.daysLeft === 0 ? "Today" : item.daysLeft === 1 ? "Tomorrow" : "InDays";
      const details =
        item.kind === "person"
          ? [formatDayMonth(item.date, lang), item.age !== null && settings.showAge ? t("birthdays.turns", { count: item.age }) : null, item.person.note.split("\n")[0]]
          : [formatDayMonth(item.date, lang), item.event.time, item.event.note.split("\n")[0]];
      return {
        title: t(`notify.${item.kind}${left}`, { name, count: item.daysLeft ?? 0 }),
        body: details.filter(Boolean).join(" · "),
        url: item.kind === "person" ? `/person/${item.person.id}` : `/event/${item.event.id}`,
      };
    };
    rescheduleNotifications(reminders.map((item) => ({ id: item.id, when: item.when, ...text(item) })));
  }, [people, groups, events, settings, today, allowed, t, lang]);

  return null;
}
