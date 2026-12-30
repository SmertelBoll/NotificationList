import type { Palette } from "./palette";

// What the browser draws around the app: the phone's status bar, scrollbars, the page under a bouncing list.
export const applyBrowserTheme = (colors: Palette) => {
  const root = document.documentElement;
  root.dataset.theme = colors.scheme;
  root.style.colorScheme = colors.scheme;
  root.style.background = colors.background;
  document.body.style.background = colors.background;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.removeAttribute("media");
    meta.setAttribute("content", colors.surface);
  });
};
