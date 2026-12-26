export const CHANGE_LIBRARY_CHANNEL = "library:change";
export const CHOOSE_FOOTAGE_CHANNEL = "library:choose-footage";
export const CHOOSE_PICTURE_CHANNEL = "library:choose-picture";
export const CHOOSE_SONG_CHANNEL = "library:choose-song";
export const SHOW_EXPORT_CHANNEL = "library:show-export";
export const READ_LIBRARY_FOLDER_CHANNEL = "library:read-folder";

/** What only the app can do for the library, because it needs a window of the system. */
export interface LibraryApi {
  /** Asks for a folder and opens or creates a library there. Returns a problem, or an empty text. */
  change: () => Promise<string>;
  /** Asks for a folder with footage. Undefined when the user closes the window. */
  chooseFootage: () => Promise<string | undefined>;
  /** Asks for a picture to search with. Undefined when the user closes the window. */
  choosePicture: () => Promise<string | undefined>;
  /** Asks for a file with music. Undefined when the user closes the window. */
  chooseSong: () => Promise<string | undefined>;
  readFolder: () => Promise<string>;
  /** Shows a finished file in the folder of the exports. */
  showExport: (file: string) => Promise<void>;
}
