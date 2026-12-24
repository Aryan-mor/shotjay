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
