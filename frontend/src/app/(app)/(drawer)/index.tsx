import { useDeferredValue, useMemo, useState } from "react";
import { upcomingBirthdays } from "@/data/birthdays";
import { useCollection } from "@/data/hooks";
import { useSettings, useToday } from "@/data/look";
import { useI18n } from "@/i18n/I18nProvider";
import { addPerson } from "@/utils/useAddOccasion";
import { Chip } from "@/components/Chip";
import { UpcomingScreen } from "@/components/UpcomingScreen";
import { withSkeleton } from "@/components/withSkeleton";

// The list goes on as it's scrolled, a year at a time, this far ahead.
const MAX_YEARS = 10;

// Upcoming birthdays; events have their own screen, Reminders.
function BirthdaysScreen() {
  const { t } = useI18n();
  const today = useToday();
  const { leapDay } = useSettings();
  const people = useCollection("people");
  const groups = useCollection("groups");

  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [years, setYears] = useState(1);
  const needle = useDeferredValue(query.trim().toLocaleLowerCase());
  // A deleted group no longer filters.
  const groupId = groups.some((group) => group.id === picked) ? picked : null;

  const months = useMemo(() => {
    const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
    return upcomingBirthdays(
      people.filter((person) => (!groupId || person.groupId === groupId) && (matches(person.name) || matches(person.note))),
      today,
      years,
      leapDay
    );
  }, [people, groupId, needle, today, years, leapDay]);
  const sortedGroups = useMemo(() => [...groups].sort((a, b) => a.name.localeCompare(b.name)), [groups]);

  return (
    <UpcomingScreen
      title={t("nav.birthdays")}
      months={months}
      today={today}
      query={query}
      onQuery={setQuery}
      filters={
        sortedGroups.length > 0 && (
          <>
            <Chip label={t("birthdays.all")} active={!groupId} onPress={() => setPicked(null)} />
            {sortedGroups.map((group) => (
              <Chip key={group.id} label={group.name} dot={group.color} active={group.id === groupId} onPress={() => setPicked(group.id)} />
            ))}
          </>
        )
      }
      empty={people.length === 0 ? { icon: "cake-variant-outline", title: t("birthdays.empty"), hint: t("birthdays.emptyHint") } : null}
      addLabel={t("person.add")}
      onAdd={() => addPerson()}
      onEndReached={() => setYears((value) => Math.min(value + 1, MAX_YEARS))}
    />
  );
}

export default withSkeleton(BirthdaysScreen, { title: "nav.birthdays", left: "menu", shape: "list" });
