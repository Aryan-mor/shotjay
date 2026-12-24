import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Connection } from "../database";
import type { ColorProfile } from "../files/color-profile";
import { sourceIdSchema, type SourceId } from "./source-id";
import { folderColors, sources, type Source } from "./table";

/** Oldest first, so that the list keeps its order when a folder is added. */
export const listSources = (db: Connection): Source[] =>
  db.select().from(sources).orderBy(sources.createdAt, sources.id).all();

export const findSource = (db: Connection, id: SourceId): Source | undefined =>
  db.select().from(sources).where(eq(sources.id, id)).get();

export const insertSource = (db: Connection, path: string): Source => {
  const source = {
    createdAt: new Date(),
    id: sourceIdSchema.parse(randomUUID()),
    isOffline: false,
    isStarted: false,
    path,
    scannedAt: null,
    skippedFiles: 0,
  };
  db.insert(sources).values(source).run();
  return source;
};

/** Also removes its files and their jobs from the index. */
export const deleteSource = (db: Connection, id: SourceId): void => {
  db.delete(sources).where(eq(sources.id, id)).run();
};

export const updateSource = (
  db: Connection,
  id: SourceId,
  change: Partial<Pick<Source, "isOffline" | "isStarted" | "scannedAt" | "skippedFiles">>,
): void => {
  db.update(sources).set(change).where(eq(sources.id, id)).run();
};

interface FolderPlace {
  folder: string;
  sourceId: SourceId;
}

/** Without a profile, the choice is taken back. */
export const saveFolderColor = (
  db: Connection,
  { folder, sourceId }: FolderPlace,
  profile: ColorProfile | null,
): void => {
  if (!profile) {
    db.delete(folderColors)
      .where(and(eq(folderColors.sourceId, sourceId), eq(folderColors.folder, folder)))
      .run();
    return;
  }
  db.insert(folderColors)
    .values({ folder, profile, sourceId })
    .onConflictDoUpdate({
      set: { profile },
      target: [folderColors.sourceId, folderColors.folder],
    })
    .run();
};
