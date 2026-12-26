import { BrowserWindow } from "electron";
import path from "node:path";
import { openLibrary } from "@packages/core/library/library";
import type { Library, ServiceDesk } from "@packages/core/library/library";
import { libraryFolderProblem } from "@packages/core/library/library-folder";
import type { Models } from "@packages/core/models/models";
import { toProblem } from "@packages/core/problem";
import { listSources } from "@packages/db/sources/query";
import { DATA_CHANGED_CHANNEL } from "../../shared/commands";
import { openModels } from "./model-folder";
import { saveFolder } from "./saved-folder";
import { startIndexer, startSearcher, startSpeaker } from "./start-worker";
import { throttle } from "./throttle";

const MIGRATIONS = path.join(import.meta.dirname, "migrations");
const SPEECH_WASM = path.join(import.meta.dirname, "tinyasr.wasm");

/** After each message the open page counts everything again, which takes time from the indexing. */
const MESSAGE_PAUSE = 2000;

const tellWindows = throttle(() => {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(DATA_CHANGED_CHANNEL);
  }
}, MESSAGE_PAUSE);

const open = (folder: string, models: Models, services: ServiceDesk): Library =>
  openLibrary({
    folder,
    migrations: MIGRATIONS,
    models,
    onChange: tellWindows,
    services,
    startIndexer,
    startSearcher,
    startSpeaker,
    speechWasm: SPEECH_WASM,
  });

export type CurrentLibrary = ReturnType<typeof keepLibrary>;

/** The library that is open now. There is always exactly one. */
export const keepLibrary = (folder: string, services: ServiceDesk) => {
  const models = openModels();
  let library = open(folder, models, services);
  return {
    /** Loads the open page again, because saved data changed without it. */
    announce: tellWindows,
    /** Opens another library. When that fails, the one before stays open. Returns the problem. */
    change: (next: string): string => {
      const sources = listSources(library.db).map((source) => source.path);
      const problem = libraryFolderProblem(next, sources);
      if (problem || next === library.folder) {
        return problem;
      }
      try {
        const opened = open(next, models, services);
        library.close();
        library = opened;
      } catch (error) {
        return toProblem(error).problem;
      }
      saveFolder(next);
      tellWindows();
      return "";
    },
    close: (): void => {
      library.close();
    },
    get: (): Library => library,
    /** Lets the work go on with tools that were just installed. */
    useNewTools: (): void => {
      library.worker.renew();
      library.queue.startMore();
    },
  };
};
