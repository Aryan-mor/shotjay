import { BrowserWindow, nativeTheme } from "electron";
import path from "node:path";
import icon from "../../resources/icon.png?asset";
import { keepWindowInTheme } from "./theme";
import { titleBarOverlay, windowBackground } from "./title-bar";

const OUT_DIR = path.resolve(import.meta.dirname, "..");

/** The window only ever shows our own UI: no new windows and no leaving the page. */
const lockNavigation = (window: BrowserWindow): void => {
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
};

const loadUi = (window: BrowserWindow): Promise<void> => {
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  return devUrl
    ? window.loadURL(devUrl)
    : window.loadFile(path.join(OUT_DIR, "renderer/index.html"));
};

export const openMainWindow = async (): Promise<void> => {
  const isDark = nativeTheme.shouldUseDarkColors;
  const window = new BrowserWindow({
    backgroundColor: windowBackground(isDark),
    height: 820,
    icon,
    minHeight: 600,
    minWidth: 880,
    show: false,
    titleBarOverlay: titleBarOverlay(isDark),
    titleBarStyle: "hidden",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(OUT_DIR, "preload/index.cjs"),
      sandbox: true,
    },
    width: 1280,
  });
  window.once("ready-to-show", () => {
    window.show();
  });
  keepWindowInTheme(window);
  lockNavigation(window);
  await loadUi(window);
};
