import type { AgentsApi } from "./agents";
import type { RunCommand } from "./commands";
import type { LibraryApi } from "./library";
import type { ServicesApi } from "./services";
import type { Theme } from "./theme";
import type { ToolsApi } from "./tools";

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
  services: ServicesApi;
  setTheme: (theme: Theme) => Promise<void>;
  tools: ToolsApi;
}
