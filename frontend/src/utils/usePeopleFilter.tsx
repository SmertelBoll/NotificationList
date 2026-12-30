import { useDeferredValue, useMemo, useState } from "react";
import { useCollection } from "@/data/hooks";
import { useI18n } from "@/i18n/I18nProvider";
import { Chip } from "@/components/Chip";

// People by a group's chip and by the text searched for; for the Birthdays and People screens.
export const usePeopleFilter = () => {
  const { t } = useI18n();
  const people = useCollection("people");
  const groups = useCollection("groups");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const needle = useDeferredValue(query.trim().toLocaleLowerCase());
  // A deleted group no longer filters.
  const groupId = groups.some((group) => group.id === picked) ? picked : null;

  const found = useMemo(() => {
    const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
    return people.filter((person) => (!groupId || person.groupId === groupId) && (matches(person.name) || matches(person.note)));
  }, [people, groupId, needle]);
  const sortedGroups = useMemo(() => [...groups].sort((a, b) => a.name.localeCompare(b.name)), [groups]);

  const chips = sortedGroups.length > 0 && (
    <>
      <Chip label={t("birthdays.all")} active={!groupId} onPress={() => setPicked(null)} />
      {sortedGroups.map((group) => (
        <Chip key={group.id} label={group.name} dot={group.color} active={group.id === groupId} onPress={() => setPicked(group.id)} />
      ))}
    </>
  );
  return { found, chips, query, setQuery, nobody: people.length === 0 };
};
