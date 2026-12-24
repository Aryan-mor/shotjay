import { ipcMain, nativeTheme, type BrowserWindow } from "electron";
import { z } from "zod";
import { THEMES } from "../shared/theme";
import { SET_THEME_CHANNEL } from "../shared/window-api";
import { titleBarOverlay, windowBackground } from "./title-bar";

const themeSchema = z.enum(THEMES);
const IS_MAC = process.platform === "darwin";

/** The UI follows `prefers-color-scheme`, which Electron derives from `themeSource`. */
export const registerThemeHandler = (): void => {
  ipcMain.handle(SET_THEME_CHANNEL, (_event, theme: unknown) => {
    nativeTheme.themeSource = themeSchema.parse(theme);
  });
};

/** Repaints what the page does not draw: the window buttons and the background behind the page. */
export const keepWindowInTheme = (window: BrowserWindow): void => {
  const repaint = (): void => {
    const isDark = nativeTheme.shouldUseDarkColors;
    window.setBackgroundColor(windowBackground(isDark));
    if (!IS_MAC) {
      window.setTitleBarOverlay(titleBarOverlay(isDark));
    }
  };
  nativeTheme.on("updated", repaint);
  window.on("closed", () => {
    nativeTheme.off("updated", repaint);
  });
};
