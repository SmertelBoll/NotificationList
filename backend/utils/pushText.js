import fs from "fs";

// Texts of the notifications, copied from the app's dictionaries (frontend: npm run push:texts); the server is
// deployed without the frontend folder.
const texts = JSON.parse(fs.readFileSync(new URL("../i18n/push.json", import.meta.url), "utf8"));

export const translate = (lang, key, params = {}) => {
  const dictionary = texts[lang] ?? texts.en;
  const plural = params.count === undefined ? null : dictionary[`${key}_${new Intl.PluralRules(lang).select(params.count)}`];
  const text = plural ?? dictionary[key] ?? dictionary[`${key}_other`] ?? key;
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => String(params[name] ?? ""));
};

const dayMonth = (date, lang) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.parse(`${date}T00:00:00Z`));

// What the phone shows; the same words as the Android app's own reminders.
export const reminderPayload = (reminder, { language, showAge }) => {
  const { kind, item, itemId, daysLeft, date, age, groupName } = reminder;
  // The group tells apart two people of the same name.
  const name = kind === "event" ? item.title : groupName ? `${item.name} (${groupName})` : item.name;
  const left = daysLeft === null ? "Hour" : daysLeft === 0 ? "Today" : daysLeft === 1 ? "Tomorrow" : "InDays";
  const details =
    kind === "person"
      ? [dayMonth(date, language), age !== null && showAge ? translate(language, "birthdays.turns", { count: age }) : null]
      : [dayMonth(date, language), item.time];
  return {
    id: reminder.id,
    title: translate(language, `notify.${kind}${left}`, { name, count: daysLeft ?? 0 }),
    body: [...details, (item.note ?? "").split("\n")[0].slice(0, 300)].filter(Boolean).join(" · "),
    url: kind === "person" ? `/person/${itemId}` : `/event/${itemId}`,
    // "Today" takes the place of yesterday's "tomorrow" instead of piling up next to it.
    tag: `${kind}:${itemId}:${date}`,
    expiresAt: reminder.expiresAt,
  };
};

export const testPayload = (language) => ({
  id: `test:${Date.now()}`,
  title: "NotificationList",
  body: translate(language, "settings.testBody"),
  url: "/profile",
  tag: "test",
  expiresAt: Date.now() + 10 * 60 * 1000,
});
