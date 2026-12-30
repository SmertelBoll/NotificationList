import type { Palette } from "./palette";

// What the browser draws around the app: the phone's status bar and navigation bar, scrollbars, the page under a
// bouncing list.

let background = "";
// The status bar continues what is at the top of the screen: the header of the open screen or window (the latest one is
// on top), or the background where there is none.
const tops: { color: string }[] = [];
// The menu at the bottom, while a screen has one.
let bottom: string | null = null;

const paint = () => {
  const top = tops.at(-1)?.color ?? background;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.removeAttribute("media");
    meta.setAttribute("content", top);
  });
  // In a browser tab the phone's navigation bar takes the page's own color.
  document.documentElement.style.background = bottom ?? background;
  document.body.style.background = bottom ?? background;
};

export const applyBrowserTheme = (colors: Palette) => {
  const root = document.documentElement;
  root.dataset.theme = colors.scheme;
  root.style.colorScheme = colors.scheme;
  // Letters in fields the browser filled in (public/index.html).
  root.style.setProperty("--text", colors.text);
  background = colors.background;
  paint();
  // Under an installed site Android paints its bar with the manifest's theme_color, the color of our bottom menu. It is
  // one color per manifest, so each theme has its own; the phone takes the new one a while after a change of theme.
  const manifest = colors.scheme === "dark" ? "/manifest.webmanifest" : "/manifest-light.webmanifest";
  const link = document.querySelector('link[rel="manifest"]');
  if (link && link.getAttribute("href") !== manifest) link.setAttribute("href", manifest);
};

// Returns what to call when this header is gone.
export const paintTop = (color: string) => {
  const top = { color };
  tops.push(top);
  paint();
  return () => {
    tops.splice(tops.indexOf(top), 1);
    paint();
  };
};

export const paintBottom = (color: string | null) => {
  bottom = color;
  paint();
};
