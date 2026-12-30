import { useCallback } from "react";
import { router } from "expo-router";
import { useDialog } from "@/components/AppDialog";
import { useI18n } from "@/i18n/I18nProvider";

export const addPerson = (date?: string) =>
  router.push({ pathname: "/person/[id]", params: { id: "new", ...(date && { day: String(Number(date.slice(8))), month: String(Number(date.slice(5, 7))) }) } });
export const addEvent = (date?: string, regular = false) =>
  router.push({ pathname: "/event/[id]", params: { id: "new", ...(date && { date }), ...(regular && { regular: "1" }) } });

// "+": a one-time or a regular event, and in the calendar a birthday too.
export const useAddOccasion = (birthdays = true) => {
  const dialog = useDialog();
  const { t } = useI18n();
  return useCallback(async () => {
    const kind = await dialog.choose({
      title: t("add.title"),
      options: [
        ...(birthdays ? [{ value: "person", label: t("add.birthday") }] : []),
        { value: "event", label: t("add.event") },
        { value: "regular", label: t("add.regular") },
      ],
      selected: birthdays ? "person" : "event",
    });
    if (kind === "person") addPerson();
    if (kind === "event") addEvent();
    if (kind === "regular") addEvent(undefined, true);
  }, [dialog, t, birthdays]);
};
