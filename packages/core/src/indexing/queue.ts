import type { Database } from "@packages/db/database";
import { millisecondsSchema, type FileId } from "@packages/db/files/file-schema";
import { saveIsMissing } from "@packages/db/files/query";
import type { JobStep } from "@packages/db/jobs/job-schema";
import { failJob, nextJob, saveCrash, saveTook, type NextJob } from "@packages/db/jobs/query";
import { readIsPaused, saveIsPaused } from "@packages/db/library/query";
import { findSource, updateSource } from "@packages/db/sources/query";
import type { SourceId } from "@packages/db/sources/source-id";
import { saveCopies } from "../copies/save-copies";
import type { FaceGroups } from "../faces/face-groups";
import { STEP_MODELS, type Models } from "../models/models";
import { cleanFileFaces, cleanFilePictures, cleanPictures } from "../moments/clean-pictures";
import { toProblem } from "../problem";
import type { Search } from "../search/search";
import type { Hearing } from "../speech/ask-speaker";
import { possibleSteps } from "./possible-steps";
import { pathOf } from "./read-anywhere";
import { saveScan } from "./save-scan";
import { createSteps } from "./steps";
import { MAX_TASKS } from "./task-limits";
import { SCAN } from "./tasks";
import { whereabouts } from "./whereabouts";
import {
  WorkerBlockedError,
  WorkerGivenUpError,
  WorkerModelError,
  WorkerStoppedError,
  type Worker,
} from "./worker";

/** A file that stopped the indexer this often is reported and left out. */
const MAX_CRASHES = 3;

interface QueueParts extends Hearing {
  db: Database;
  faceGroups: FaceGroups;
  /** The folder of the library. */
  folder: string;
  models: Models;
  /** Something changed that a screen may show. */
  onChange: () => void;
  search: Search;
  worker: Worker;
}

export type Queue = ReturnType<typeof createQueue>;

/** Looks through folders and works off the jobs in the database, a few at a time. */
export const createQueue = ({
  db,
  faceGroups,
  folder,
  models,
  onChange,
  search,
  speaker,
  speechWasm,
  worker,
}: QueueParts) => {
  const foldersToScan = new Set<SourceId>();
  const scanning = new Set<SourceId>();
  const running = new Map<FileId, NextJob>();
  /** Each ends when its pictures are saved or removed. */
  const faceSearches = new Set<Promise<void>>();
  let isPaused = readIsPaused(db);
  let isClosed = false;
  /** Files were added, changed or removed, so there can be other copies now. */
  let hasNewFiles = true;
  /** Faces can be new since the groups were finished, also from an earlier run of the app. */
  let hasNewFaces = true;
  let isFinishingFaces = false;
  /** Why nothing can run, for example because ffmpeg is missing. */
  let problem = "";

  const steps = createSteps({
    db,
    faceGroups,
    faceModel: models.faces.folder,
    folder,
    isClosed: () => isClosed,
    model: models.search.folder,
    search,
    speaker,
    speechModel: models.speech.folder,
    speechWasm,
    worker,
  });

  const pictures = {
    db,
    folder,
    isBusy: (id: FileId): boolean =>
      isClosed || ["faces", "split"].includes(running.get(id)?.step ?? ""),
  };

  const crashed = ({ crashes, fileId, step }: NextJob): void => {
    if (crashes + 1 < MAX_CRASHES) {
      saveCrash(db, fileId, step, crashes + 1);
      return;
    }
    failJob(db, fileId, step, new WorkerStoppedError().message);
  };

  const unreadable = async (job: NextJob, error: unknown): Promise<void> => {
    const place = await whereabouts(job.root, pathOf(job));
    if (isClosed) {
      return;
    }
    if (place === "here") {
      failJob(db, job.fileId, job.step, toProblem(error).problem);
    } else if (place === "gone") {
      saveIsMissing(db, [job.fileId], true);
    } else {
      updateSource(db, job.sourceId, { isOffline: true });
    }
  };

  const rejectModel = (step: JobStep, reason: string): void => {
    const id = STEP_MODELS[step];
    if (id) {
      models[id].reject(reason);
    }
  };

  const work = async (job: NextJob): Promise<void> => {
    const start = performance.now();
    try {
      await steps[job.step](job);
      if (!isClosed) {
        const took = Math.round(performance.now() - start);
        saveTook(db, job.fileId, job.step, millisecondsSchema.parse(took));
      }
    } catch (error) {
      if (isClosed) {
        return;
      }
      // A speech process that cannot run must not stop everything else.
      const isSpeechStuck = job.step === "speech" && error instanceof WorkerGivenUpError;
      if (error instanceof WorkerModelError || isSpeechStuck) {
        rejectModel(job.step, error.message);
      } else if (error instanceof WorkerBlockedError) {
        problem = error.message;
      } else if (error instanceof WorkerStoppedError) {
        crashed(job);
      } else {
        await unreadable(job, error);
      }
    }
  };

  const scan = async (sourceId: SourceId): Promise<void> => {
    const source = findSource(db, sourceId);
    if (!source) {
      return;
    }
    try {
      const found = await worker.ask(SCAN, { root: source.path });
      if (!isClosed && findSource(db, sourceId)) {
        saveScan(db, sourceId, found);
        hasNewFiles = true;
      }
    } catch (error) {
      if (isClosed) {
        return;
      }
      if (error instanceof WorkerBlockedError) {
        problem = error.message;
        foldersToScan.add(sourceId);
      } else if (error instanceof WorkerStoppedError) {
        foldersToScan.add(sourceId);
      } else {
        updateSource(db, sourceId, { isOffline: true });
      }
    }
  };

  /** What was read could not be saved. Going on would only read the same files again and again. */
  const stopWithProblem = (error: unknown): void => {
    problem = `The library could not be saved. ${toProblem(error).problem}`;
  };

  const startScan = (): boolean => {
    const sourceId = [...foldersToScan].find((id) => !scanning.has(id));
    if (!sourceId) {
      return false;
    }
    foldersToScan.delete(sourceId);
    scanning.add(sourceId);
    void scan(sourceId)
      .catch(stopWithProblem)
      .finally(() => {
        scanning.delete(sourceId);
        startMore();
      });
    return true;
  };

  /** Speech is recognized one file at a time. */
  const startableSteps = (): readonly JobStep[] => {
    const isHearing = [...running.values()].some(({ step }) => step === "speech");
    return possibleSteps(db, models).filter((step) => step !== "speech" || !isHearing);
  };

  const startJob = (): boolean => {
    const isSuspectRunning = [...running.values()].some(({ crashes }) => crashes > 0);
    if (isPaused || isSuspectRunning) {
      return false;
    }
    const job = nextJob(db, [...running.keys()], startableSteps());
    // A file that may have stopped the indexer runs alone, so that it is clear which one it was.
    if (!job || (job.crashes > 0 && running.size > 0)) {
      return false;
    }
    running.set(job.fileId, job);
    const done = work(job)
      .catch(stopWithProblem)
      .finally(() => {
        let cleanup: Promise<void> | undefined;
        running.delete(job.fileId);
        hasNewFaces ||= job.step === "faces";
        if (job.step === "identify") {
          hasNewFiles = true;
        } else if (job.step === "split") {
          void cleanFilePictures(pictures, job.fileId).catch(ignoreLeftovers);
        } else if (job.step === "faces") {
          cleanup = cleanFileFaces(pictures, job.fileId).catch(ignoreLeftovers);
        }
        startMore();
        return cleanup;
      });
    if (job.step === "faces") {
      faceSearches.add(done);
      void done.finally(() => faceSearches.delete(done));
    }
    return true;
  };

  /** Pictures that could not be removed now are removed when the library is opened again. */
  const ignoreLeftovers = (): void => undefined;

  /** Only when all files are identified. Otherwise a copy would be split before it is found out. */
  const updateCopies = (): void => {
    const isIdentifying =
      scanning.size > 0 ||
      [...running.values()].some(({ step }) => step === "identify") ||
      nextJob(db, [], ["identify"]) !== undefined;
    if (!hasNewFiles || isIdentifying) {
      return;
    }
    hasNewFiles = false;
    saveCopies(db);
    void cleanPictures(pictures).catch(ignoreLeftovers);
  };

  /** Only when no more faces are being searched, so that the groups are looked over once. */
  const finishFaces = (): void => {
    const isSearching =
      [...running.values()].some(({ step }) => step === "faces") ||
      (possibleSteps(db, models).includes("faces") && nextJob(db, [], ["faces"]) !== undefined);
    if (!hasNewFaces || isFinishingFaces || isSearching) {
      return;
    }
    hasNewFaces = false;
    isFinishingFaces = true;
    void faceGroups
      .finish(() => isClosed)
      .then(() => {
        if (!isClosed) {
          onChange();
        }
      })
      .catch(stopWithProblem)
      .finally(() => {
        isFinishingFaces = false;
      });
  };

  const startNext = (): boolean => {
    if (isClosed || problem || running.size + scanning.size >= MAX_TASKS) {
      return false;
    }
    return startScan() || startJob();
  };

  function startMore(): void {
    if (isClosed) {
      return;
    }
    try {
      updateCopies();
      finishFaces();
    } catch (error) {
      stopWithProblem(error);
    }
    let hasStarted = true;
    while (hasStarted) {
      hasStarted = startNext();
    }
    onChange();
  }

  const setPaused = (next: boolean): void => {
    isPaused = next;
    saveIsPaused(db, next);
    startMore();
  };

  return {
    /** Folders were removed or started. */
    checkCopies: (): void => {
      hasNewFiles = true;
      startMore();
    },
    /** Nothing is saved after this, so the database can be closed. */
    close: (): void => {
      isClosed = true;
      speaker.stop();
      worker.stop();
    },
    /** Waits for the face searches that are running now. */
    faceSearchesDone: async (): Promise<void> => {
      await Promise.all(faceSearches);
    },
    /** Also tries again after a problem that stopped everything. */
    continue: (): void => {
      problem = "";
      speaker.forgive();
      worker.forgive();
      setPaused(false);
    },
    pause: (): void => {
      setPaused(true);
    },
    scan: (sourceIds: readonly SourceId[]): void => {
      for (const id of sourceIds) {
        foldersToScan.add(id);
      }
      startMore();
    },
    /** Starts jobs that were added or changed outside of the queue. */
    startMore,
    status: () => ({
      isPaused,
      problem,
      running: running.size,
      scanning: [...new Set([...foldersToScan, ...scanning])],
    }),
  };
};
