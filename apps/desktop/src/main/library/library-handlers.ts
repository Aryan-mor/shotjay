import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from "electron";
import { runCommand } from "@packages/core/commands";
import { PHOTO_EXTENSIONS } from "@packages/media/folder/media-kind";
import { RUN_COMMAND_CHANNEL } from "../../shared/commands";
import {
  CHANGE_LIBRARY_CHANNEL,
  CHOOSE_FOOTAGE_CHANNEL,
  CHOOSE_PICTURE_CHANNEL,
  READ_LIBRARY_FOLDER_CHANNEL,
} from "../../shared/library";
import type { CurrentLibrary } from "./current-library";

const askForPath = async (options: OpenDialogOptions): Promise<string | undefined> => {
  const [window] = BrowserWindow.getAllWindows();
  const { filePaths } = await (window
    ? dialog.showOpenDialog(window, options)
    : dialog.showOpenDialog(options));
  return filePaths[0];
};

export const registerLibraryHandlers = (library: CurrentLibrary): void => {
  ipcMain.handle(RUN_COMMAND_CHANNEL, (_event, name: unknown, input: unknown) =>
    runCommand(library.get(), name, input),
  );
  ipcMain.handle(CHOOSE_FOOTAGE_CHANNEL, () =>
    askForPath({
      buttonLabel: "Add this folder",
      properties: ["openDirectory"],
      title: "Choose a folder with videos and photos",
    }),
  );
  ipcMain.handle(CHOOSE_PICTURE_CHANNEL, () =>
    askForPath({
      buttonLabel: "Search with this picture",
      filters: [
        { name: "Pictures", extensions: [...PHOTO_EXTENSIONS].map((dotted) => dotted.slice(1)) },
      ],
      properties: ["openFile"],
      title: "Choose a picture to search with",
    }),
  );
  ipcMain.handle(READ_LIBRARY_FOLDER_CHANNEL, () => library.get().folder);
  ipcMain.handle(CHANGE_LIBRARY_CHANNEL, async () => {
    const folder = await askForPath({
      buttonLabel: "Use this folder",
      properties: ["openDirectory", "createDirectory", "promptToCreate"],
      title: "Choose an empty folder, or one with a Shotjay library",
    });
    return folder ? library.change(folder) : "";
  });
};
