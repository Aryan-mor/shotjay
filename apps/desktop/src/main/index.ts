import { app, BrowserWindow, dialog } from "electron";
import { toProblem } from "@packages/core/problem";
import { openAgentAccess } from "./agents/open-agent-access";
import { adoptOldData } from "./library/old-data";
import { startLibrary } from "./library/start-library";
import { allowMediaScheme } from "./media/media-protocol";
import { openServices } from "./services/open-services";
import { registerThemeHandler } from "./theme";
import { registerTools } from "./tools/register-tools";
import { refreshToolPath } from "./tools/tool-path";
import { openMainWindow } from "./window";

const openIfNone = (): void => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void openMainWindow();
  }
};

const focusExisting = (): void => {
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) {
    window.restore();
  }
  window?.focus();
};

const start = async (): Promise<void> => {
  await app.whenReady();
  registerThemeHandler();
  adoptOldData(app.getPath("userData"));
  await refreshToolPath();
  const services = openServices();
  const library = startLibrary(services);
  if (!library) {
    app.quit();
    return;
  }
  registerTools({
    onInstalled: library.useNewTools,
    onModel: (model) => services.useLocal("ollama", "Ollama", model),
  });
  const agents = await openAgentAccess(library);
  app.on("will-quit", () => {
    // First, so that no agent asks a library that is closed.
    void agents.close();
    library.close();
  });
  await openMainWindow();
  app.on("activate", openIfNone);
};

const stopWithProblem = (error: unknown): void => {
  dialog.showErrorBox("Shotjay could not start", toProblem(error).problem);
  app.exit(1);
};

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

allowMediaScheme();
if (app.requestSingleInstanceLock()) {
  app.on("second-instance", focusExisting);
  start().catch(stopWithProblem);
} else {
  app.quit();
}
