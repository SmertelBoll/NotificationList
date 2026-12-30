// Wall-clock time in a user's time zone <-> moments, with what Node has built in.

const formatters = new Map();
const formatterFor = (timeZone) => {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
};

export const isTimeZone = (value) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const partsAt = (ms, timeZone) => Object.fromEntries(formatterFor(timeZone).formatToParts(ms).map(({ type, value }) => [type, value]));

export const localDateAt = (ms, timeZone) => {
  const { year, month, day } = partsAt(ms, timeZone);
  return `${year}-${month}-${day}`;
};

const offsetAt = (ms, timeZone) => {
  const { year, month, day, hour, minute, second } = partsAt(ms, timeZone);
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(ms / 1000) * 1000;
};

const DAY_MS = 86_400_000;

// The moment of "YYYY-MM-DD" "HH:MM" there. When the clocks change: an hour that happens twice means the first one;
// one that doesn't exist moves forward, as the phone's own clock does.
export const momentIn = (date, time, timeZone) => {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const before = offsetAt(wall - DAY_MS, timeZone);
  const after = offsetAt(wall + DAY_MS, timeZone);
  const early = wall - before;
  if (before === after || offsetAt(early, timeZone) === before) return early;
  const late = wall - after;
  return offsetAt(late, timeZone) === after ? late : early;
};
