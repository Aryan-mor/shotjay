import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { countWhere } from "../count-where";
import type { Connection } from "../database";
import { ofIdentifying } from "../jobs/of-identifying";
import { jobs } from "../jobs/table";
import { folderColors } from "../sources/table";
import type { ColorProfile } from "./color-profile";
import { effectiveProfile, ofFileFolder } from "./effective-profile";
import { files } from "./table";

const isVideo = eq(files.kind, "video");
const isIdentifiedVideo = and(isVideo, eq(jobs.state, "done"));

const countProfile = (profile: ColorProfile) =>
  countWhere(and(isIdentifiedVideo, eq(effectiveProfile, profile)));

const selectFolders = (db: Connection) =>
  db
    .select({
      /** Chosen by the user for the clips without a mark. */
      chosenProfile: folderColors.profile,
      /** Files that repeat a main file somewhere else in the library. */
      copies: countWhere(isNotNull(files.copyOf)),
      /** Clips in which the camera left no color mark, whether or not the user chose for them. */
      clipsWithoutMark: countWhere(and(isIdentifiedVideo, isNull(files.detectedProfile))),
      clipsWithoutProfile: countWhere(and(isIdentifiedVideo, isNull(effectiveProfile))),
      duration: sql<number>`coalesce(sum(${files.duration}), 0)`.mapWith(Number),
      failed: countWhere(eq(jobs.state, "failed")),
      folder: files.folder,
      missing: countWhere(eq(files.isMissing, true)),
      photos: countWhere(eq(files.kind, "photo")),
      profiles: {
        "dji-flat": countProfile("dji-flat"),
        normal: countProfile("normal"),
        "s-log3": countProfile("s-log3"),
      } satisfies Record<ColorProfile, unknown>,
      sourceId: files.sourceId,
      videos: countWhere(isVideo),
      waiting: countWhere(eq(jobs.state, "waiting")),
    })
    .from(files)
    .leftJoin(folderColors, ofFileFolder)
    .leftJoin(jobs, ofIdentifying)
    .groupBy(files.sourceId, files.folder)
    .orderBy(files.folder)
    .all();

const selectCameras = (db: Connection) =>
  db
    .selectDistinct({ camera: files.camera, folder: files.folder, sourceId: files.sourceId })
    .from(files)
    .orderBy(files.camera)
    .all();

/** What a list of folders shows, one row for each folder that holds files itself. */
export const summarizeFolders = (db: Connection) => {
  const cameras = selectCameras(db);
  return selectFolders(db).map((row) => ({
    ...row,
    cameras: cameras
      .filter(({ folder, sourceId }) => folder === row.folder && sourceId === row.sourceId)
      .flatMap(({ camera }) => camera ?? []),
  }));
};

export type FolderSummary = ReturnType<typeof summarizeFolders>[number];
