import { and, asc, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Connection } from "../database";
import { effectiveProfile, ofFileFolder } from "../files/effective-profile";
import type { FileId, Milliseconds } from "../files/file-schema";
import { files } from "../files/table";
import { frames, moments } from "../moments/table";
import { folderColors, sources } from "../sources/table";
import { reelIdSchema, reelItemIdSchema, type ReelId, type ReelItemId } from "./reel-schema";
import { reelItems, reels, type Reel, type ReelItem } from "./table";

export const listReels = (db: Connection) =>
  db
    .select({
      ...getTableColumns(reels),
      items: sql`count(${reelItems.id})`.mapWith(Number),
      /** Photos add nothing, because they have no length of their own. */
      length: sql`coalesce(sum(${reelItems.end} - ${reelItems.start}), 0)`.mapWith(Number),
    })
    .from(reels)
    .leftJoin(reelItems, eq(reelItems.reelId, reels.id))
    .groupBy(reels.id)
    .orderBy(desc(reels.createdAt))
    .all();

export const findReel = (db: Connection, id: ReelId): Reel | undefined =>
  db.select().from(reels).where(eq(reels.id, id)).get();

export const insertReel = (db: Connection, name: string, note: string): ReelId => {
  const id = reelIdSchema.parse(randomUUID());
  db.insert(reels).values({ createdAt: new Date(), id, name, note }).run();
  return id;
};

export const saveReel = (
  db: Connection,
  id: ReelId,
  change: Partial<Pick<Reel, "name" | "note">>,
): void => {
  db.update(reels).set(change).where(eq(reels.id, id)).run();
};

export const deleteReel = (db: Connection, id: ReelId): void => {
  db.delete(reels).where(eq(reels.id, id)).run();
};

export const findReelItem = (db: Connection, id: ReelItemId): ReelItem | undefined =>
  db.select().from(reelItems).where(eq(reelItems.id, id)).get();

/** The items in their order, with what is needed to show and export them. */
export const listReelItems = (db: Connection, reelId: ReelId) =>
  db
    .select({
      ...getTableColumns(reelItems),
      duration: files.duration,
      folder: files.folder,
      frameRate: files.frameRate,
      hasSound: files.hasSound,
      isMissing: files.isMissing,
      isOffline: sources.isOffline,
      kind: files.kind,
      name: files.name,
      profile: effectiveProfile,
      root: sources.path,
    })
    .from(reelItems)
    .innerJoin(files, eq(files.id, reelItems.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .leftJoin(folderColors, ofFileFolder)
    .where(eq(reelItems.reelId, reelId))
    .orderBy(asc(reelItems.position))
    .all();

export type ReelItemDetails = ReturnType<typeof listReelItems>[number];

export const appendReelItem = (
  db: Connection,
  item: Pick<ReelItem, "end" | "fileId" | "reelId" | "start">,
): ReelItemId => {
  const id = reelItemIdSchema.parse(randomUUID());
  const last = db
    .select({ position: sql`coalesce(max(${reelItems.position}), -1)`.mapWith(Number) })
    .from(reelItems)
    .where(eq(reelItems.reelId, item.reelId))
    .get();
  db.insert(reelItems)
    .values({ ...item, id, position: (last?.position ?? -1) + 1 })
    .run();
  return id;
};

export const saveRange = (
  db: Connection,
  id: ReelItemId,
  range: Pick<ReelItem, "end" | "start">,
): void => {
  db.update(reelItems).set(range).where(eq(reelItems.id, id)).run();
};

export const saveOrder = (db: Connection, ids: readonly ReelItemId[]): void => {
  for (const [position, id] of ids.entries()) {
    db.update(reelItems).set({ position }).where(eq(reelItems.id, id)).run();
  }
};

export const deleteReelItem = (db: Connection, id: ReelItemId): void => {
  db.delete(reelItems).where(eq(reelItems.id, id)).run();
};

/** The moment of the file that shares the most time with a range. After a new split it is another one. */
export const findMomentAt = (
  db: Connection,
  fileId: FileId,
  { end, start }: { end: Milliseconds; start: Milliseconds },
) => {
  const shared = sql`min(${moments.end}, ${end}) - max(${moments.start}, ${start})`;
  const moment = db
    .select()
    .from(moments)
    .where(and(eq(moments.fileId, fileId), sql`${shared} >= 0`))
    .orderBy(sql`${shared} desc`, asc(moments.start))
    .get();
  if (!moment) {
    return undefined;
  }
  const picture = db
    .select({ at: frames.at })
    .from(frames)
    .where(eq(frames.momentId, moment.id))
    // The first picture inside the range, or else the first one of the moment.
    .orderBy(sql`${frames.at} < ${start}`, asc(frames.at))
    .get();
  return { ...moment, pictureAt: picture?.at };
};
