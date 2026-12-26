import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Connection } from "../database";
import type { FileId } from "../files/file-schema";
import { files } from "../files/table";
import type { PictureSet } from "../moments/moment-schema";
import { frames, moments } from "../moments/table";
import type { SourceId } from "../sources/source-id";
import { cameraOfFile, correctedDate } from "./corrected-date";
import { cameraClocks } from "./table";

export interface CameraPlace {
  /** Empty for the files that name no camera. */
  camera: string;
  sourceId: SourceId;
}

const dateOf = (aggregate: "max" | "min") =>
  sql<Date | null>`${sql.raw(aggregate)}(${correctedDate})`.mapWith(files.capturedAt);

/** The cameras of every added folder, with the first and last date of their files. Copies do not count. */
export const listCameras = (db: Connection) =>
  db
    .select({
      camera: cameraOfFile,
      difference: cameraClocks.difference,
      files: count(),
      first: dateOf("min"),
      last: dateOf("max"),
      sourceId: files.sourceId,
    })
    .from(files)
    .leftJoin(
      cameraClocks,
      and(eq(cameraClocks.sourceId, files.sourceId), eq(cameraClocks.camera, cameraOfFile)),
    )
    .where(isNull(files.copyOf))
    .groupBy(files.sourceId, cameraOfFile)
    .orderBy(cameraOfFile)
    .all();

/** The files of a camera that have a date, the oldest first. */
export const listDatedFiles = (db: Connection, { camera, sourceId }: CameraPlace) =>
  db
    .select({
      capturedAt: files.capturedAt,
      folder: files.folder,
      id: files.id,
      name: files.name,
    })
    .from(files)
    .where(
      and(
        eq(files.sourceId, sourceId),
        eq(cameraOfFile, camera),
        isNull(files.copyOf),
        isNotNull(files.capturedAt),
      ),
    )
    .orderBy(files.capturedAt, files.name)
    .all();

/** The first thumbnail of a file, when it was already split into moments. */
export const findFirstPicture = (
  db: Connection,
  fileId: FileId,
): undefined | { at: number; pictureSet: PictureSet } =>
  db
    .select({ at: frames.at, pictureSet: moments.pictureSet })
    .from(moments)
    .innerJoin(frames, eq(frames.momentId, moments.id))
    .where(eq(moments.fileId, fileId))
    .orderBy(moments.start, frames.at)
    .limit(1)
    .get();

/** Without a difference, what the camera wrote counts again. */
export const saveClock = (
  db: Connection,
  { camera, sourceId }: CameraPlace,
  difference: null | number,
): void => {
  if (difference === null) {
    db.delete(cameraClocks)
      .where(and(eq(cameraClocks.sourceId, sourceId), eq(cameraClocks.camera, camera)))
      .run();
    return;
  }
  db.insert(cameraClocks)
    .values({ camera, difference, sourceId })
    .onConflictDoUpdate({
      set: { difference },
      target: [cameraClocks.sourceId, cameraClocks.camera],
    })
    .run();
};
