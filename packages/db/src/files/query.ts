import { and, eq, getTableColumns, inArray, isNull, ne } from "drizzle-orm";
import type { Connection } from "../database";
import type { SourceId } from "../sources/source-id";
import { folderColors } from "../sources/table";
import type { ColorProfile } from "./color-profile";
import { effectiveProfile, ofFileFolder } from "./effective-profile";
import type { FileId, Fingerprint } from "./file-schema";
import { files, type File } from "./table";

/** SQLite allows a limited number of values in one statement. */
const ROWS_PER_STATEMENT = 500;

const inParts = <Item>(items: readonly Item[], run: (part: Item[]) => void): void => {
  for (let start = 0; start < items.length; start += ROWS_PER_STATEMENT) {
    run(items.slice(start, start + ROWS_PER_STATEMENT));
  }
};

export const findFile = (db: Connection, id: FileId): File | undefined =>
  db.select().from(files).where(eq(files.id, id)).get();

/** A file with the color profile that counts for it. */
export const findFileWithProfile = (db: Connection, id: FileId) =>
  db
    .select({ ...getTableColumns(files), profile: effectiveProfile })
    .from(files)
    .leftJoin(folderColors, ofFileFolder)
    .where(eq(files.id, id))
    .get();

export const listSourceFiles = (db: Connection, sourceId: SourceId): File[] =>
  db.select().from(files).where(eq(files.sourceId, sourceId)).all();

export const insertFiles = (db: Connection, rows: readonly (typeof files.$inferInsert)[]): void => {
  inParts(rows, (part) => {
    db.insert(files).values(part).run();
  });
};

export const updateFile = (db: Connection, id: FileId, change: Partial<Omit<File, "id">>): void => {
  db.update(files).set(change).where(eq(files.id, id)).run();
};

export const saveIsMissing = (db: Connection, ids: readonly FileId[], isMissing: boolean): void => {
  inParts(ids, (part) => {
    db.update(files).set({ isMissing }).where(inArray(files.id, part)).run();
  });
};

export const deleteFile = (db: Connection, id: FileId): void => {
  db.delete(files).where(eq(files.id, id)).run();
};

/** Other files with the same content. */
export const listTwins = (db: Connection, id: FileId, fingerprint: Fingerprint): File[] =>
  db
    .select()
    .from(files)
    .where(and(eq(files.fingerprint, fingerprint), ne(files.id, id)))
    .all();

export const saveChosenProfile = (
  db: Connection,
  id: FileId,
  chosenProfile: ColorProfile | null,
): File | undefined =>
  db.update(files).set({ chosenProfile }).where(eq(files.id, id)).returning().get();

/** Videos of one folder in which the camera left no color mark, and which can be opened now. */
export const listUnmarkedVideos = (db: Connection, sourceId: SourceId, folder: string): File[] =>
  db
    .select()
    .from(files)
    .where(
      and(
        eq(files.sourceId, sourceId),
        eq(files.folder, folder),
        eq(files.kind, "video"),
        eq(files.isMissing, false),
        isNull(files.detectedProfile),
      ),
    )
    .orderBy(files.name)
    .all();
