import { and, eq, isNotNull } from "drizzle-orm";
import type { Connection } from "../database";
import type { FileId, Milliseconds } from "../files/file-schema";
import type { Labels } from "./label-schema";
import { LABEL_GROUPS, type LabelSource } from "./labels";
import type { MomentId } from "./moment-schema";
import { frames, labels, moments } from "./table";
import type { PackedVector } from "./vector-schema";

/** The thumbnails of a file, each with the folder it is in. */
export const listFileFrames = (db: Connection, fileId: FileId) =>
  db
    .select({ at: frames.at, momentId: frames.momentId, pictureSet: moments.pictureSet })
    .from(frames)
    .innerJoin(moments, eq(moments.id, frames.momentId))
    .where(eq(moments.fileId, fileId))
    .orderBy(moments.start, frames.at)
    .all();

export type FileFrame = ReturnType<typeof listFileFrames>[number];

export const saveVector = (
  db: Connection,
  { at, momentId }: { at: Milliseconds; momentId: MomentId },
  vector: PackedVector,
): void => {
  db.update(frames)
    .set({ vector })
    .where(and(eq(frames.momentId, momentId), eq(frames.at, at)))
    .run();
};

/** The vectors of all thumbnails, or of those of one file. */
export const listVectors = (db: Connection, fileId?: FileId) =>
  db
    .select({ fileId: moments.fileId, momentId: frames.momentId, vector: frames.vector })
    .from(frames)
    .innerJoin(moments, eq(moments.id, frames.momentId))
    .where(and(isNotNull(frames.vector), fileId && eq(moments.fileId, fileId)))
    .all();

/** Puts new labels of one source in the place of those from before. */
export const replaceLabels = (
  db: Connection,
  momentId: MomentId,
  source: LabelSource,
  found: Labels,
): void => {
  db.delete(labels)
    .where(and(eq(labels.momentId, momentId), eq(labels.source, source)))
    .run();
  for (const group of LABEL_GROUPS) {
    const value = found[group];
    if (value) {
      db.insert(labels).values({ group, momentId, source, value }).run();
    }
  }
};
