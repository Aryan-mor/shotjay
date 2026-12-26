import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { closeDatabase, openDatabase, type Database } from "@packages/db/database";
import { addMissingJobs, restartOldSteps } from "@packages/db/jobs/query";
import { readLanguages } from "@packages/db/library/query";
import { listSources } from "@packages/db/sources/query";
import { WORK_FOLDER } from "@packages/media/picture/work-folder";
import type { Services } from "@packages/services/service-schema";
import { createFaceGroups, type FaceGroups } from "../faces/face-groups";
import { createFaceHistory, type FaceHistory } from "../faces/face-history";
import { createFilmJobs, type FilmJobs } from "../films/film-jobs";
import { createQueue, type Queue } from "../indexing/queue";
import { createWorker, type StartWorker, type Worker } from "../indexing/worker";
import { MODEL_IDS, type Models } from "../models/models";
import { createSearch, type Search } from "../search/search";
import type { Hearing } from "../speech/ask-speaker";
import { LIBRARY_FILE } from "./library-folder";
import { cacheFolder } from "./library-paths";

export interface Library extends Hearing {
  /** Stops the work and then closes the database. */
  close: () => void;
  db: Database;
  faceGroups: FaceGroups;
  faceHistory: FaceHistory;
  films: FilmJobs;
  folder: string;
  models: Models;
  queue: Queue;
  search: Search;
  services: ServiceDesk;
  worker: Worker;
}

/** The services of the user. Their keys are kept outside of the library. */
export interface ServiceDesk {
  read: () => Promise<Services>;
}

interface LibraryParts {
  folder: string;
  migrations: string;
  models: Models;
  onChange: () => void;
  services: ServiceDesk;
  /** Reads files. */
  startIndexer: StartWorker;
  /** Only works for the search, so that nobody waits for it until a file is done. */
  startSearcher: StartWorker;
  /** Only recognizes speech, which takes seconds at a time. */
  startSpeaker: StartWorker;
  /** `tinyasr.wasm`, which is part of the app. */
  speechWasm: string;
}

/** Opens the library in a folder, or creates it there, and looks for changes in the user's folders. */
export const openLibrary = ({
  folder,
  migrations,
  models,
  onChange,
  services,
  startIndexer,
  startSearcher,
  startSpeaker,
  speechWasm,
}: LibraryParts): Library => {
  mkdirSync(folder, { recursive: true });
  const db = openDatabase(path.join(folder, LIBRARY_FILE), migrations);
  db.transaction((tx) => {
    restartOldSteps(tx);
    addMissingJobs(tx);
  });
  rmSync(path.join(cacheFolder(folder), WORK_FOLDER), { force: true, recursive: true });
  models.speech.choose(readLanguages(db));
  const worker = createWorker(startIndexer);
  const searcher = createWorker(startSearcher);
  const speaker = createWorker(startSpeaker);
  const search = createSearch({ db, model: models.search, worker: searcher });
  const faceGroups = createFaceGroups(db);
  const queue = createQueue({
    db,
    faceGroups,
    folder,
    models,
    onChange,
    search,
    speaker,
    speechWasm,
    worker,
  });
  const listeners = MODEL_IDS.map((id) =>
    models[id].listen(() => {
      if (models[id].state().status === "ready") {
        speaker.forgive();
        queue.startMore();
      } else {
        onChange();
      }
    }),
  );
  const films = createFilmJobs(db, onChange);
  queue.scan(listSources(db).map(({ id }) => id));
  return {
    close: () => {
      for (const stopListening of listeners) {
        stopListening();
      }
      films.close();
      searcher.stop();
      queue.close();
      closeDatabase(db);
    },
    db,
    faceGroups,
    faceHistory: createFaceHistory(),
    films,
    folder,
    models,
    queue,
    search,
    services,
    speaker,
    speechWasm,
    worker,
  };
};
