import { and, eq, exists, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { Connection } from "../database";
import { faces } from "../faces/table";
import type { FileId } from "../files/file-schema";
import { files } from "../files/table";
import { STEP_VERSIONS, type JobState, type JobStep } from "../jobs/job-schema";
import { ofIdentifying } from "../jobs/of-identifying";
import { jobs } from "../jobs/table";
import { moments } from "../moments/table";
import { sources } from "../sources/table";

/** Every identified file with what is needed to find its copies. */
export const listForCopies = (db: Connection) =>
  db
    .select({
      copyOf: files.copyOf,
      duration: files.duration,
      fingerprint: sql<string>`${files.fingerprint}`,
      folder: files.folder,
      hasMoments: sql<boolean>`${exists(
        db.select({ id: moments.id }).from(moments).where(eq(moments.fileId, files.id)),
      )}`.mapWith(Boolean),
      id: files.id,
      isHere: sql<boolean>`${files.isMissing} = 0 and ${sources.isOffline} = 0`.mapWith(Boolean),
      isStarted: sources.isStarted,
      name: files.name,
      sourceId: files.sourceId,
    })
    .from(files)
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(isNotNull(files.fingerprint))
    .orderBy(sources.createdAt, files.folder, files.name)
    .all();

export type CopyCandidate = ReturnType<typeof listForCopies>[number];

export const saveCopyOf = (db: Connection, id: FileId, copyOf: FileId | null): void => {
  db.update(files).set({ copyOf }).where(eq(files.id, id)).run();
};

/** Copies have no moments of their own. */
export const clearCopies = (db: Connection): void => {
  const copies = db.select({ id: files.id }).from(files).where(isNotNull(files.copyOf));
  db.delete(jobs)
    .where(and(sql`${jobs.fileId} in ${copies}`, ne(jobs.step, "identify")))
    .run();
  db.delete(moments)
    .where(sql`${moments.fileId} in ${copies}`)
    .run();
  db.delete(faces)
    .where(sql`${faces.fileId} in ${copies}`)
    .run();
};

/** Gives every main file of the started folders a job for the split step, if it has none. */
export const requestSplits = (db: Connection): void => {
  const wanted = db
    .select({
      crashes: sql<number>`0`.as("crashes"),
      error: sql<null>`null`.as("error"),
      fileId: files.id,
      state: sql<JobState>`'waiting'`.as("state"),
      step: sql<JobStep>`'split'`.as("step"),
      stepVersion: sql<number>`${STEP_VERSIONS.split}`.as("step_version"),
      took: sql<null>`null`.as("took_ms"),
    })
    .from(files)
    .innerJoin(sources, and(eq(sources.id, files.sourceId), eq(sources.isStarted, true)))
    .innerJoin(jobs, and(ofIdentifying, eq(jobs.state, "done")))
    .where(isNull(files.copyOf))
    .orderBy(sql`${files}.rowid`);
  db.insert(jobs).select(wanted).onConflictDoNothing().run();
};
