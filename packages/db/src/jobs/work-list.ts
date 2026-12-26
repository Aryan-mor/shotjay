import { and, eq, isNotNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Connection } from "../database";
import { files } from "../files/table";
import { sources } from "../sources/table";
import { jobs } from "./table";

const splits = alias(jobs, "splits");
const embeds = alias(jobs, "embeds");
const measures = alias(jobs, "measures");
const speeches = alias(jobs, "speeches");
const faceRuns = alias(jobs, "face_runs");

/** Every identified file with what tells how long the later steps take for it, or took. */
export const listWork = (db: Connection) =>
  db
    .select({
      copyOf: files.copyOf,
      duration: files.duration,
      embed: { state: embeds.state, took: embeds.took },
      faces: { state: faceRuns.state, took: faceRuns.took },
      frameRate: files.frameRate,
      hasSound: files.hasSound,
      height: files.height,
      id: files.id,
      isHere: sql<boolean>`${files.isMissing} = 0 and ${sources.isOffline} = 0`.mapWith(Boolean),
      isStarted: sources.isStarted,
      kind: files.kind,
      measure: { state: measures.state, took: measures.took },
      sourceId: files.sourceId,
      speech: { state: speeches.state, took: speeches.took },
      split: { state: splits.state, took: splits.took },
      videoCodec: files.videoCodec,
      width: files.width,
    })
    .from(files)
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .leftJoin(splits, and(eq(splits.fileId, files.id), eq(splits.step, "split")))
    .leftJoin(embeds, and(eq(embeds.fileId, files.id), eq(embeds.step, "embed")))
    .leftJoin(measures, and(eq(measures.fileId, files.id), eq(measures.step, "measure")))
    .leftJoin(speeches, and(eq(speeches.fileId, files.id), eq(speeches.step, "speech")))
    .leftJoin(faceRuns, and(eq(faceRuns.fileId, files.id), eq(faceRuns.step, "faces")))
    .where(isNotNull(files.fingerprint))
    .all();

export type WorkItem = ReturnType<typeof listWork>[number];
