import { and, count, eq } from "drizzle-orm";
import { correctedDate } from "../cameras/corrected-date";
import type { Connection } from "../database";
import { ofIdentifying } from "../jobs/of-identifying";
import { jobs } from "../jobs/table";
import type { SourceId } from "../sources/source-id";
import { folderColors } from "../sources/table";
import { effectiveProfile, ofFileFolder } from "./effective-profile";
import { files } from "./table";

interface FilePage {
  folder: string;
  limit: number;
  offset: number;
  sourceId: SourceId;
}

/** One page of the files of a folder, by name, and how many there are. */
export const listFolderFiles = (db: Connection, { folder, limit, offset, sourceId }: FilePage) => {
  const inFolder = and(eq(files.sourceId, sourceId), eq(files.folder, folder));
  const page = db
    .select({
      camera: files.camera,
      capturedAt: correctedDate,
      chosenProfile: files.chosenProfile,
      copyOf: files.copyOf,
      detectedProfile: files.detectedProfile,
      duration: files.duration,
      error: jobs.error,
      frameRate: files.frameRate,
      height: files.height,
      id: files.id,
      isMissing: files.isMissing,
      kind: files.kind,
      name: files.name,
      profile: effectiveProfile,
      size: files.size,
      state: jobs.state,
      width: files.width,
    })
    .from(files)
    .leftJoin(folderColors, ofFileFolder)
    .leftJoin(jobs, ofIdentifying)
    .where(inFolder)
    .orderBy(files.name)
    .limit(limit)
    .offset(offset)
    .all();
  const total = db.select({ count: count() }).from(files).where(inFolder).get()?.count ?? 0;
  return { files: page, total };
};
