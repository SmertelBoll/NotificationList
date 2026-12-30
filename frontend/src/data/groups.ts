import type { Group } from "./types";

// The user's own order; groups never moved (new ones too) come after it, by name.
export const sortGroups = (groups: Group[]) =>
  [...groups].sort((a, b) => {
    const [first, second] = [a.order ?? Infinity, b.order ?? Infinity];
    return first === second ? a.name.localeCompare(b.name) : first < second ? -1 : 1;
  });

// One group of a sorted list taken to another place: the groups whose number changes.
export const moveGroup = (sorted: Group[], from: number, to: number): Group[] => {
  if (from === to) return [];
  const list = [...sorted];
  list.splice(to, 0, ...list.splice(from, 1));
  return list.flatMap((group, order) => (group.order === order ? [] : [{ ...group, order }]));
};
