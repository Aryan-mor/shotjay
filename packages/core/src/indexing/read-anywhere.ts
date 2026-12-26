import path from "node:path";
import type { Connection } from "@packages/db/database";
import type { FileId } from "@packages/db/files/file-schema";
import { listReadingPlaces, type ReadingPlace } from "@packages/db/files/reading-places";
import { WorkerBlockedError, WorkerModelError, WorkerStoppedError } from "./worker";

export const pathOf = ({ folder, name, root }: Pick<ReadingPlace, "folder" | "name" | "root">) =>
  path.join(root, folder, name);

/** Reads a file from the quickest place, and from the next one if that does not work. */
export const readAnywhere = async <Result>(
  db: Connection,
  id: FileId,
  read: (place: ReadingPlace, file: string) => Promise<Result>,
): Promise<Result> => {
  let problem: unknown = new Error("This file cannot be opened now");
  for (const place of listReadingPlaces(db, id)) {
    try {
      return await read(place, pathOf(place));
    } catch (error) {
      if (
        error instanceof WorkerBlockedError ||
        error instanceof WorkerModelError ||
        error instanceof WorkerStoppedError
      ) {
        throw error;
      }
      problem = error;
    }
  }
  throw problem;
};

/** Smaller versions of a file are too small to find faces in wide shots. */
const LEAST_FACE_SIDE = 1280;

interface MainFile {
  height: null | number;
  id: FileId;
  width: null | number;
}

/** Like `readAnywhere`, but only from places with enough detail for faces. */
export const readForFaces = <Result>(
  db: Connection,
  main: MainFile,
  read: (place: ReadingPlace, file: string) => Promise<Result>,
): Promise<Result> => {
  const longerSide = ({ height, width }: Omit<MainFile, "id">): number =>
    Math.max(width ?? 0, height ?? 0);
  return readAnywhere(db, main.id, (place, file) => {
    const least = Math.min(LEAST_FACE_SIDE, longerSide(main));
    if (place.id !== main.id && longerSide(place) < least) {
      throw new Error("This copy is too small to find faces in it");
    }
    return read(place, file);
  });
};
