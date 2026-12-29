import { useCallback } from "react";
import { router } from "expo-router";
import { useDialog } from "@/components/AppDialog";
import { useI18n } from "@/i18n/I18nProvider";

export const addPerson = (date?: string) =>
  router.push({ pathname: "/person/[id]", params: { id: "new", ...(date && { day: String(Number(date.slice(8))), month: String(Number(date.slice(5, 7))) }) } });
export const addEvent = (date?: string) => router.push({ pathname: "/event/[id]", params: { id: "new", ...(date && { date }) } });

// "+": a birthday or a one-time event; from the calendar, for that day.
export const useAddOccasion = () => {
  const dialog = useDialog();
  const { t } = useI18n();
  return useCallback(async () => {
    const kind = await dialog.choose({
      title: t("add.title"),
      options: [
        { value: "person", label: t("add.birthday") },
        { value: "event", label: t("add.event") },
      ],
      selected: "person",
    });
    if (kind === "person") addPerson();
    if (kind === "event") addEvent();
  }, [dialog, t]);
};
