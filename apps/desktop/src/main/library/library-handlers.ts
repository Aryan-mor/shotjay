import { BrowserWindow, dialog, ipcMain, shell, type OpenDialogOptions } from "electron";
import path from "node:path";
import { z } from "zod";
import { runCommand } from "@packages/core/commands";
import { exportFolder } from "@packages/core/library/library-paths";
import { PHOTO_EXTENSIONS } from "@packages/media/folder/media-kind";
import { RUN_COMMAND_CHANNEL } from "../../shared/commands";
import {
  CHANGE_LIBRARY_CHANNEL,
  CHOOSE_FOOTAGE_CHANNEL,
  CHOOSE_PICTURE_CHANNEL,
  CHOOSE_SONG_CHANNEL,
  READ_LIBRARY_FOLDER_CHANNEL,
  SHOW_EXPORT_CHANNEL,
} from "../../shared/library";
import type { CurrentLibrary } from "./current-library";

const SOUND_EXTENSIONS = ["aac", "flac", "m4a", "mp3", "mp4", "ogg", "opus", "wav", "webm", "wma"];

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
  ipcMain.handle(CHOOSE_SONG_CHANNEL, () =>
    askForPath({
      buttonLabel: "Use this music",
      filters: [{ name: "Music and videos", extensions: SOUND_EXTENSIONS }],
      properties: ["openFile"],
      title: "Choose a file with music",
    }),
  );
  ipcMain.handle(SHOW_EXPORT_CHANNEL, (_event, file: unknown) => {
    const name = path.basename(z.string().parse(file));
    shell.showItemInFolder(path.join(exportFolder(library.get().folder), name));
  });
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
