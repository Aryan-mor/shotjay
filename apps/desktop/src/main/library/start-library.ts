import { dialog } from "electron";
import type { ServiceDesk } from "@packages/core/library/library";
import { hasLibrary } from "@packages/core/library/library-folder";
import { serveMedia } from "../media/media-protocol";
import { keepLibrary, type CurrentLibrary } from "./current-library";
import { registerLibraryHandlers } from "./library-handlers";
import { defaultFolder, readSavedFolder } from "./saved-folder";

const ANSWERS = ["Try again", "Use the standard library", "Quit"];
const TRY_AGAIN = 0;
const USE_STANDARD = 1;

/**
 * The folder to open. A chosen library can be on a drive that is not connected. A new, empty one
 * in its place would look as if everything was lost, so the user decides.
 */
const folderToOpen = (): string | undefined => {
  const saved = readSavedFolder();
  if (!saved) {
    return defaultFolder();
  }
  while (!hasLibrary(saved)) {
    const answer = dialog.showMessageBoxSync({
      buttons: ANSWERS,
      cancelId: ANSWERS.length - 1,
      detail: saved,
      message: "Your library was not found. Is its drive connected?",
      type: "warning",
    });
    if (answer !== TRY_AGAIN) {
      return answer === USE_STANDARD ? defaultFolder() : undefined;
    }
  }
  return saved;
};

/** Opens the library. Undefined when the user wants to quit instead. */
export const startLibrary = (services: ServiceDesk): CurrentLibrary | undefined => {
  const folder = folderToOpen();
  if (!folder) {
    return undefined;
  }
  const library = keepLibrary(folder, services);
  registerLibraryHandlers(library);
  serveMedia(() => library.get().folder);
  return library;
};
