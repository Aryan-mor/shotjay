import { mkdir, rm, statfs } from "node:fs/promises";
import path from "node:path";
import type { Connection, Database } from "@packages/db/database";
import type { NewFace } from "@packages/db/faces/face-schema";
import { listFaceIds, replaceFaces } from "@packages/db/faces/query";
import type { FileId, Fingerprint, Milliseconds } from "@packages/db/files/file-schema";
import { findFileWithProfile } from "@packages/db/files/query";
import type { ReadingPlace } from "@packages/db/files/reading-places";
import { CONTENT_STEPS, stepFits, type JobStep } from "@packages/db/jobs/job-schema";
import { finishJob, hasJob, requestJob, type NextJob } from "@packages/db/jobs/query";
import { readAreFacesOff, readLanguages } from "@packages/db/library/query";
import { listFileMoments, replaceMoments, saveScores } from "@packages/db/moments/query";
import {
  listFileFrames,
  replaceLabels,
  saveVector,
  type FileFrame,
} from "@packages/db/moments/vector-query";
import type { PackedVector } from "@packages/db/moments/vector-schema";
import { replaceSpeech } from "@packages/db/speech/query";
import type { Sentence } from "@packages/db/speech/speech-schema";
import type { Measured } from "@packages/media/measure/measure-schema";
import { tableFolderOf } from "@packages/media/picture/work-folder";
import type { Split } from "@packages/media/split/split-schema";
import { unpack } from "@packages/vision/vectors/vectors";
import { areSavedAlike, type FaceGroups } from "../faces/face-groups";
import {
  cacheFolder,
  fileFaceFolder,
  filePictureFolder,
  pictureFile,
} from "../library/library-paths";
import type { Search } from "../search/search";
import { uniformWords } from "../search/uniform-text";
import { askSpeaker, type Hearing } from "../speech/ask-speaker";
import { pathOf, readAnywhere } from "./read-anywhere";
import { saveDetails } from "./save-details";
import { EMBED_PICTURES, FIND_FACES, IDENTIFY, MEASURE, SPLIT_PHOTO, SPLIT_VIDEO } from "./tasks";
import { WorkerBlockedError, type Worker } from "./worker";

const LEAST_SPACE = 1024 ** 3;

/** A film of an hour has thousands of frames, which are asked for in parts. */
const FRAMES_PER_ASK = 32;

/** Smaller versions of a file are too small to find faces in wide shots. */
const LEAST_FACE_SIDE = 1280;

const checkSpace = async (folder: string): Promise<void> => {
  const { bavail, bsize } = await statfs(folder);
  if (bavail * bsize < LEAST_SPACE) {
    throw new WorkerBlockedError(
      "Less than 1 GB is free on the drive with the library. Make room there and continue.",
    );
  }
};

type Main = NonNullable<ReturnType<typeof findFileWithProfile>>;

const readMain = (db: Connection, id: FileId): Main => {
  const main = findFileWithProfile(db, id);
  if (!main) {
    throw new Error("This file is no longer in the library");
  }
  return main;
};

export const sizeOf = ({ height, width }: ReadingPlace) => ({
  height: height ?? 0,
  width: width ?? 0,
});

interface StepParts extends Hearing {
  db: Database;
  folder: string;
  faceGroups: FaceGroups;
  /** The folder with the face model. */
  faceModel: string;
  /** Nothing can be saved any more. */
  isClosed: () => boolean;
  /** The folder with the search model. */
  model: string;
  /** The folder with the speech model. */
  speechModel: string;
  search: Search;
  worker: Worker;
}

/** What each step does with one file: ask the indexer, and save the answer. */
export const createSteps = ({
  db,
  faceGroups,
  faceModel,
  folder,
  isClosed,
  model,
  search,
  speaker,
  speechModel,
  speechWasm,
  worker,
}: StepParts): Record<JobStep, (job: NextJob) => Promise<void>> => {
  const cache = cacheFolder(folder);

  /** False if the file or its colors changed in the meantime. Then the step has to run again. */
  const isStillRight = (
    tx: Connection,
    { fingerprint, id, profile }: Main & { fingerprint: Fingerprint | null },
  ): boolean => {
    const now = findFileWithProfile(tx, id);
    return now?.copyOf === null && now.fingerprint === fingerprint && now.profile === profile;
  };

  const askForSplit = (main: Main): Promise<Split> => {
    const folders = { cache, pictures: filePictureFolder(folder, main.id) };
    return readAnywhere(db, main.id, (place, file) => {
      const photo = { ...sizeOf(place), file };
      return main.kind === "photo"
        ? worker.ask(SPLIT_PHOTO, { folders, photo })
        : worker.ask(SPLIT_VIDEO, {
            clip: { ...photo, duration: main.duration ?? 0, profile: main.profile ?? "normal" },
            folders,
          });
    });
  };

  const saveSplit = (main: Main, { moments, pictureSet }: Split): boolean =>
    db.transaction((tx) => {
      if (!isStillRight(tx, main)) {
        return false;
      }
      replaceMoments(tx, main.id, pictureSet, moments);
      finishJob(tx, main.id, "split");
      for (const step of CONTENT_STEPS) {
        // What is said does not change with a new split or with other colors.
        const isKept = step === "speech" && hasJob(tx, main.id, step);
        if (step !== "split" && !isKept && stepFits(step, main)) {
          requestJob(tx, main.id, step);
        }
      }
      return true;
    });

  /** The times of the thumbnails, in parts. A photo is one picture without a time. */
  const timesOf = ({ id, kind }: Main): (Milliseconds[] | null)[] => {
    if (kind === "photo") {
      return [null];
    }
    const times = [...new Set(listFileFrames(db, id).map(({ at }) => at))];
    times.sort((one, other) => one - other);
    return Array.from({ length: Math.ceil(times.length / FRAMES_PER_ASK) }, (_, part) =>
      times.slice(part * FRAMES_PER_ASK, (part + 1) * FRAMES_PER_ASK),
    );
  };

  const findFaces = (main: Main) => {
    const parts = timesOf(main);
    const original = Math.max(main.width ?? 0, main.height ?? 0);
    return readAnywhere(db, main.id, async (place, file) => {
      const { height, width } = sizeOf(place);
      if (place.id !== main.id && Math.max(height, width) < Math.min(LEAST_FACE_SIDE, original)) {
        throw new Error("This copy is too small to find faces in it");
      }
      const found: (NewFace & { at: Milliseconds })[] = [];
      for (const times of parts) {
        if (isClosed() || readAreFacesOff(db)) {
          break;
        }
        const answer = await worker.ask(FIND_FACES, {
          file,
          height,
          model: faceModel,
          pictures: fileFaceFolder(folder, main.id),
          profile: main.profile ?? "normal",
          tableFolder: tableFolderOf(cache),
          times,
          width,
        });
        found.push(...answer);
      }
      return found;
    });
  };

  const saveFaces = (main: Main, found: Awaited<ReturnType<typeof findFaces>>): void => {
    const hadFaces = listFaceIds(db, main.id).length > 0;
    const isSaved = db.transaction((tx) => {
      // All face data can have been deleted while this file was searched.
      const isWanted = !readAreFacesOff(tx) && hasJob(tx, main.id, "faces");
      if (!isWanted || !isStillRight(tx, main)) {
        return false;
      }
      replaceFaces(tx, main.id, found, areSavedAlike);
      finishJob(tx, main.id, "faces");
      return true;
    });
    if (hadFaces) {
      faceGroups.forget();
    }
    if (isSaved) {
      faceGroups.addFile(main.id);
    }
  };

  const saveEmbedded = (
    main: Main,
    frames: readonly FileFrame[],
    vectors: readonly PackedVector[],
    findLabels: Awaited<ReturnType<Search["labeler"]>>,
  ): void => {
    const pictures = frames.flatMap((frame, index) => {
      const vector = vectors[index];
      return vector ? [{ ...frame, vector }] : [];
    });
    db.transaction((tx) => {
      if (!isStillRight(tx, main)) {
        return;
      }
      for (const picture of pictures) {
        saveVector(tx, picture, picture.vector);
      }
      for (const [id, own] of Map.groupBy(pictures, ({ momentId }) => momentId)) {
        replaceLabels(tx, id, "local", findLabels(own.map(({ vector }) => unpack(vector))));
      }
      finishJob(tx, main.id, "embed");
    });
    search.index.markChanged(main.id);
  };

  const saveMeasured = (main: Main, measured: Measured): void => {
    db.transaction((tx) => {
      if (!isStillRight(tx, main)) {
        return;
      }
      for (const { id, scores } of measured) {
        saveScores(tx, id, scores);
      }
      finishJob(tx, main.id, "measure");
    });
  };

  const saveSpoken = (main: Main, sentences: readonly Sentence[]): void => {
    db.transaction((tx) => {
      const now = findFileWithProfile(tx, main.id);
      if (now?.copyOf !== null || now.fingerprint !== main.fingerprint) {
        return;
      }
      replaceSpeech(tx, main.id, sentences, uniformWords);
      finishJob(tx, main.id, "speech");
    });
  };

  return {
    embed: async ({ fileId }) => {
      const main = readMain(db, fileId);
      const frames = listFileFrames(db, fileId);
      const pictures = frames.map(({ at, pictureSet }) =>
        pictureFile(folder, fileId, pictureSet, at),
      );
      const [vectors, findLabels] = await Promise.all([
        worker.ask(EMBED_PICTURES, { model, pictures }),
        search.labeler(),
      ]);
      if (!isClosed()) {
        saveEmbedded(main, frames, vectors, findLabels);
      }
    },
    faces: async ({ fileId }) => {
      const main = readMain(db, fileId);
      const found = await findFaces(main);
      if (!isClosed()) {
        saveFaces(main, found);
      }
    },
    identify: async (job) => {
      const details = await worker.ask(IDENTIFY, { file: pathOf(job), kind: job.kind });
      if (!isClosed()) {
        await saveDetails(db, job.fileId, details);
      }
    },
    measure: async ({ fileId }) => {
      const main = readMain(db, fileId);
      const moments = listFileMoments(db, fileId).map(({ end, id, start }) => ({ end, id, start }));
      const measured = await readAnywhere(db, fileId, (place, file) =>
        worker.ask(MEASURE, {
          ...sizeOf(place),
          cache,
          duration: main.duration ?? 0,
          file,
          hasSound: place.hasSound ?? false,
          moments,
          profile: main.profile ?? "normal",
        }),
      );
      if (!isClosed()) {
        saveMeasured(main, measured);
      }
    },
    speech: async ({ fileId }) => {
      const main = readMain(db, fileId);
      const sentences = await askSpeaker({
        db,
        fileId,
        folder,
        languages: readLanguages(db),
        model: speechModel,
        speaker,
        speechWasm,
      });
      if (!isClosed()) {
        saveSpoken(main, sentences);
      }
    },
    split: async ({ fileId }) => {
      await mkdir(cache, { recursive: true });
      await checkSpace(cache);
      const main = readMain(db, fileId);
      const split = await askForSplit(main);
      if (!isClosed() && !saveSplit(main, split)) {
        await rm(path.join(filePictureFolder(folder, fileId), split.pictureSet), {
          force: true,
          recursive: true,
        });
      }
    },
  };
};
