import type { TitleBarOverlayOptions } from "electron";

/** Must match `--titlebar-height` in the renderer's `main.css`. */
export const TITLE_BAR_HEIGHT = 56;

/** The page shows through the window buttons, so they sit on the title bar like the rest of it. */
const TRANSPARENT = "#00000000";

/** Hex copies of the `--background` and `--foreground` colors: the window cannot read CSS. */
const WINDOW_COLORS = {
  dark: { background: "#241f1c", foreground: "#f1eeeb" },
  light: { background: "#f4f1ec", foreground: "#231e18" },
} as const;

const colorsFor = (isDark: boolean) => WINDOW_COLORS[isDark ? "dark" : "light"];

export const windowBackground = (isDark: boolean): string => colorsFor(isDark).background;

/** Colors and height of the native minimize, maximize and close buttons. */
export const titleBarOverlay = (isDark: boolean): TitleBarOverlayOptions => ({
  color: TRANSPARENT,
  height: TITLE_BAR_HEIGHT,
  symbolColor: colorsFor(isDark).foreground,
});
