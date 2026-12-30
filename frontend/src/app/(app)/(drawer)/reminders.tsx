import { useDeferredValue, useState } from "react";
import { isPast, upcomingEvents } from "@/data/birthdays";
import { useCollection } from "@/data/hooks";
import { useI18n } from "@/i18n/I18nProvider";
import { toLocalDate } from "@/utils/dates";
import { useAddOccasion } from "@/utils/useAddOccasion";
import { useClock } from "@/utils/useClock";
import { Chip } from "@/components/Chip";
import { UpcomingScreen } from "@/components/UpcomingScreen";
import { withSkeleton } from "@/components/withSkeleton";

type Kind = "all" | "once" | "regular";

// One-time and regular events, each with its next date. A one-time one leaves for the archive at its time.
function RemindersScreen() {
  const { t } = useI18n();
  const now = new Date(useClock());
  const events = useCollection("events");
  const add = useAddOccasion(false);

  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Kind>("all");
  const needle = useDeferredValue(query.trim().toLocaleLowerCase());

  const current = events.filter((event) => !isPast(event, now));
  // With one kind only there is nothing to choose between.
  const both = current.some((event) => event.repeat) && current.some((event) => !event.repeat);
  const kind = both ? picked : "all";
  const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
  const months = upcomingEvents(
    current.filter((event) => (kind === "all" || (kind === "regular") === Boolean(event.repeat)) && (matches(event.title) || matches(event.note))),
    now
  );

  return (
    <UpcomingScreen
      title={t("nav.reminders")}
      months={months}
      today={toLocalDate(now)}
      query={query}
      onQuery={setQuery}
      filters={
        both && (
          <>
            <Chip label={t("remindersPage.all")} active={kind === "all"} onPress={() => setPicked("all")} />
            <Chip label={t("remindersPage.once")} active={kind === "once"} onPress={() => setPicked("once")} />
            <Chip label={t("remindersPage.regular")} active={kind === "regular"} onPress={() => setPicked("regular")} />
          </>
        )
      }
      empty={current.length === 0 ? { icon: "bell-outline", title: t("remindersPage.empty"), hint: t("remindersPage.emptyHint") } : null}
      addLabel={t("add.title")}
      actionTitle={t("common.add")}
      onAdd={() => {
        // The new one is seen in the list whatever its kind.
        setPicked("all");
        add();
      }}
    />
  );
}

export default withSkeleton(RemindersScreen, { title: "nav.reminders", left: "menu", shape: "list" });
