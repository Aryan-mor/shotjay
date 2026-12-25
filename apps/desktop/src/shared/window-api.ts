import type { AgentsApi } from "./agents";
import type { RunCommand } from "./commands";
import type { LibraryApi } from "./library";
import type { Theme } from "./theme";

export const SET_THEME_CHANNEL = "theme:set";

/** What the preload script exposes to the UI as `window.shotjay`. */
export interface WindowApi {
  agents: AgentsApi;
  library: LibraryApi;
  /** Runs after saved data changed without the UI. Returns a function that stops it. */
  onDataChanged: (onChange: () => void) => () => void;
  /** Where a file is that the user dropped on the window. */
  pathOfFile: (file: File) => string;
  platform: NodeJS.Platform;
  run: RunCommand;
  setTheme: (theme: Theme) => Promise<void>;
}
