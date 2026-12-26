import { and, eq, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { countWhere } from "../count-where";
import type { Connection } from "../database";
import { effectiveProfile, ofFileFolder } from "../files/effective-profile";
import type { FileId, Milliseconds } from "../files/file-schema";
import { files } from "../files/table";
import { readAreFacesOff } from "../library/query";
import { folderColors, sources } from "../sources/table";
import { CONTENT_STEPS, JOB_STEPS, STEP_VERSIONS, stepFits, type JobStep } from "./job-schema";
import { jobs } from "./table";

const FRESH = { crashes: 0, error: null, state: "waiting" } as const;

/** Lets a step run for a file, also when it ran before. */
export const requestJob = (db: Connection, fileId: FileId, step: JobStep): void => {
  const fresh = { ...FRESH, stepVersion: STEP_VERSIONS[step] };
  db.insert(jobs)
    .values({ ...fresh, fileId, step })
    .onConflictDoUpdate({ set: fresh, target: [jobs.fileId, jobs.step] })
    .run();
};

const isJob = (fileId: FileId, step: JobStep) => and(eq(jobs.fileId, fileId), eq(jobs.step, step));

export const finishJob = (db: Connection, fileId: FileId, step: JobStep): void => {
  db.update(jobs).set({ error: null, state: "done" }).where(isJob(fileId, step)).run();
};

export const saveTook = (
  db: Connection,
  fileId: FileId,
  step: JobStep,
  took: Milliseconds,
): void => {
  db.update(jobs).set({ took }).where(isJob(fileId, step)).run();
};

export const hasJob = (db: Connection, fileId: FileId, step: JobStep): boolean =>
  db.select({ step: jobs.step }).from(jobs).where(isJob(fileId, step)).get() !== undefined;

export const deleteJobs = (db: Connection, fileId: FileId, steps: readonly JobStep[]): void => {
  db.delete(jobs)
    .where(and(eq(jobs.fileId, fileId), inArray(jobs.step, [...steps])))
    .run();
};

/** Takes back one step for all files. */
export const deleteStep = (db: Connection, step: JobStep): void => {
  db.delete(jobs).where(eq(jobs.step, step)).run();
};

export const failJob = (db: Connection, fileId: FileId, step: JobStep, error: string): void => {
  db.update(jobs).set({ error, state: "failed" }).where(isJob(fileId, step)).run();
};

export const saveCrash = (db: Connection, fileId: FileId, step: JobStep, crashes: number): void => {
  db.update(jobs).set({ crashes }).where(isJob(fileId, step)).run();
};

/** After an update of the app, steps that became better run again. */
export const restartOldSteps = (db: Connection): void => {
  for (const step of Object.keys(STEP_VERSIONS) as JobStep[]) {
    const stepVersion = STEP_VERSIONS[step];
    db.update(jobs)
      .set({ ...FRESH, stepVersion })
      .where(and(eq(jobs.step, step), ne(jobs.stepVersion, stepVersion)))
      .run();
  }
};

/** Files that were split by an older version of the app get the jobs of the steps that are new. */
export const addMissingJobs = (db: Connection): void => {
  const others = alias(jobs, "others");
  const areFacesOff = readAreFacesOff(db);
  for (const step of CONTENT_STEPS.filter((one) => one !== "faces" || !areFacesOff)) {
    const without = db
      .select({ fileId: jobs.fileId, hasSound: files.hasSound, kind: files.kind })
      .from(jobs)
      .innerJoin(files, eq(files.id, jobs.fileId))
      .leftJoin(others, and(eq(others.fileId, jobs.fileId), eq(others.step, step)))
      .where(and(eq(jobs.step, "split"), eq(jobs.state, "done"), isNull(others.step)))
      .all();
    for (const file of without.filter((one) => stepFits(step, one))) {
      requestJob(db, file.fileId, step);
    }
  }
};

/** Without a file, everything that failed is tried again. */
export const retryFailed = (db: Connection, fileId?: FileId): void => {
  db.update(jobs)
    .set(FRESH)
    .where(and(eq(jobs.state, "failed"), fileId ? eq(jobs.fileId, fileId) : undefined))
    .run();
};

const isWaiting = eq(jobs.state, "waiting");
const canRun = and(eq(files.isMissing, false), eq(sources.isOffline, false));

const stepOrder = sql`case ${jobs.step} ${sql.join(
  JOB_STEPS.map((step, index) => sql`when ${step} then ${index}`),
  sql` `,
)} end`;

/** The next job whose file can be opened. Jobs that stopped the indexer before come last. */
export const nextJob = (
  db: Connection,
  running: readonly FileId[],
  steps: readonly JobStep[] = JOB_STEPS,
) =>
  db
    .select({
      crashes: jobs.crashes,
      fileId: jobs.fileId,
      folder: files.folder,
      kind: files.kind,
      name: files.name,
      root: sources.path,
      sourceId: files.sourceId,
      step: jobs.step,
    })
    .from(jobs)
    .innerJoin(files, eq(files.id, jobs.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(
      and(isWaiting, canRun, notInArray(jobs.fileId, [...running]), inArray(jobs.step, [...steps])),
    )
    .orderBy(jobs.crashes, stepOrder, sql`${jobs}.rowid`)
    .limit(1)
    .get();

export type NextJob = NonNullable<ReturnType<typeof nextJob>>;

const NO_JOBS = { done: 0, failed: 0, unreachable: 0, waiting: 0 };

/** The videos that were split, or will be, with the color profile that counts for them. */
export const listSplitProfiles = (db: Connection) =>
  db
    .select({ fileId: jobs.fileId, profile: effectiveProfile })
    .from(jobs)
    .innerJoin(files, eq(files.id, jobs.fileId))
    .leftJoin(folderColors, ofFileFolder)
    .where(and(eq(jobs.step, "split"), eq(files.kind, "video")))
    .all();

/** Jobs of files that cannot be opened now are counted in `unreachable`, not in `waiting`. */
export const countJobs = (db: Connection) => {
  const rows = db
    .select({
      done: countWhere(eq(jobs.state, "done")),
      failed: countWhere(eq(jobs.state, "failed")),
      step: jobs.step,
      unreachable: countWhere(
        and(isWaiting, or(eq(files.isMissing, true), eq(sources.isOffline, true))),
      ),
      waiting: countWhere(and(isWaiting, canRun)),
    })
    .from(jobs)
    .innerJoin(files, eq(files.id, jobs.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .groupBy(jobs.step)
    .all();
  const countStep = (wanted: JobStep) => {
    const { step: _step, ...counts } = rows.find(({ step }) => step === wanted) ?? {
      ...NO_JOBS,
      step: wanted,
    };
    return counts;
  };
  return {
    embed: countStep("embed"),
    faces: countStep("faces"),
    identify: countStep("identify"),
    measure: countStep("measure"),
    speech: countStep("speech"),
    split: countStep("split"),
  };
};

export const listFailures = (db: Connection, limit: number) =>
  db
    .select({
      error: jobs.error,
      fileId: jobs.fileId,
      folder: files.folder,
      name: files.name,
      root: sources.path,
      step: jobs.step,
    })
    .from(jobs)
    .innerJoin(files, eq(files.id, jobs.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(eq(jobs.state, "failed"))
    .orderBy(sources.path, files.folder, files.name)
    .limit(limit)
    .all();
