// "Chrome · Windows" for the list of sessions. The order matters: most browsers also call themselves Chrome or Safari.
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser/, "Samsung Internet"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

const find = (list: [RegExp, string][], agent: string) => list.find(([pattern]) => pattern.test(agent))?.[1];

export const browserName = (): string | null => {
  const agent = navigator.userAgent;
  // An iPad introduces itself as a Mac, but a Mac has no touch screen.
  const system = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1 ? "iPad" : find(SYSTEMS, agent);
  return [find(BROWSERS, agent), system].filter(Boolean).join(" · ") || null;
};
