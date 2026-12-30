import { useMemo, useState } from "react";
import { upcomingBirthdays } from "@/data/birthdays";
import { useSettings, useToday } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { addPerson } from "@/utils/useAddOccasion";
import { usePeopleFilter } from "@/utils/usePeopleFilter";
import { UpcomingScreen } from "@/components/UpcomingScreen";
import { withSkeleton } from "@/components/withSkeleton";

// The list goes on as it's scrolled, a year at a time, this far ahead.
const MAX_YEARS = 10;

// Upcoming birthdays; events have their own screen, Reminders.
function BirthdaysScreen() {
  const { t } = useI18n();
  const today = useToday();
  const { leapDay } = useSettings();
  const { found, chips, query, setQuery, nobody } = usePeopleFilter();
  const [years, setYears] = useState(1);
  const months = useMemo(() => upcomingBirthdays(found, today, years, leapDay), [found, today, years, leapDay]);

  return (
    <UpcomingScreen
      title={t("nav.birthdays")}
      months={months}
      today={today}
      query={query}
      onQuery={setQuery}
      filters={chips}
      empty={nobody ? { icon: "cake-variant-outline", title: t("birthdays.empty"), hint: t("birthdays.emptyHint") } : null}
      addLabel={t("person.add")}
      onAdd={() => addPerson()}
      onEndReached={() => setYears((value) => Math.min(value + 1, MAX_YEARS))}
    />
  );
}

export default withSkeleton(BirthdaysScreen, { title: "nav.birthdays", left: "menu", shape: "list" });
