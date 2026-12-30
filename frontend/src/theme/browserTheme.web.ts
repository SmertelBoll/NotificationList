import type { Palette } from "./palette";

// What the browser draws around the app: the phone's status bar, scrollbars, the page under a bouncing list.
export const applyBrowserTheme = (colors: Palette) => {
  const root = document.documentElement;
  root.dataset.theme = colors.scheme;
  root.style.colorScheme = colors.scheme;
  paintPage(colors.background);
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.removeAttribute("media");
    meta.setAttribute("content", colors.surface);
  });
};

// The page's own color: in a browser tab the phone's navigation bar takes it. An installed site has no say there:
// Chrome colors that bar by the phone's light or dark mode. `color` null: the theme's background.
let bottom: string | null = null;
export const applyBrowserBottom = (color: string | null, background: string) => {
  bottom = color;
  paintPage(background);
};
const paintPage = (background: string) => {
  document.documentElement.style.background = bottom ?? background;
  document.body.style.background = bottom ?? background;
};
