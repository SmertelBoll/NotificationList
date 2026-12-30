import { useMemo } from "react";
import { QUICK_COLORS } from "@/constants/appearance";
import { useAuth } from "@/auth/AuthProvider";
import type { UserSettings } from "@/api/types";
import { toLocalDate } from "@/utils/dates";
import { useClock } from "@/utils/useClock";
import { sortGroups } from "./groups";
import { useCollection } from "./hooks";
import { DEFAULT_BIRTHDAY_PLAN, DEFAULT_EVENT_PLAN } from "./reminders";
import type { Group, Person } from "./types";

export const DEFAULT_SETTINGS: UserSettings = {
  notifications: true,
  reminderTime: "09:00",
  birthdayReminder: DEFAULT_BIRTHDAY_PLAN,
  eventReminder: DEFAULT_EVENT_PLAN,
  showAge: true,
  showBirthdays: true,
  showEvents: true,
  showRegular: true,
  leapDay: "feb28",
  firstDayOfWeek: 1,
  dateFormat: "dd/mm/yyyy",
};

// The user's settings; the defaults stand in for one saved before it existed.
export const useSettings = (): UserSettings => {
  const saved = useAuth().user?.settings;
  return useMemo(() => ({ ...DEFAULT_SETTINGS, ...saved }), [saved]);
};

// Today as "YYYY-MM-DD"; turns over at midnight while the screen is open.
export const useToday = () => toLocalDate(new Date(useClock()));

export const useGroupMap = () => {
  const groups = useCollection("groups");
  return useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
};

// All groups in the user's order.
export const useSortedGroups = () => {
  const groups = useCollection("groups");
  return useMemo(() => sortGroups(groups), [groups]);
};

// A person has their own color or takes that of their group; without one, a steady color picked from the id.
export const personColor = (person: Pick<Person, "id" | "color" | "groupId">, groups: Map<string, Group>) => {
  if (person.color) return person.color;
  const group = person.groupId ? groups.get(person.groupId) : undefined;
  if (group) return group.color;
  let hash = 0;
  for (const char of person.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return QUICK_COLORS[hash % QUICK_COLORS.length];
};
