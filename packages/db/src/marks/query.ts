import { and, eq, inArray, ne } from "drizzle-orm";
import type { Connection } from "../database";
import type { FileId } from "../files/file-schema";
import { files } from "../files/table";
import { labelGroupSchema, labelValueSchema } from "../moments/label-schema";
import { labels, moments } from "../moments/table";
import { sources } from "../sources/table";
import { momentsOf, newestMarks } from "./fit-marks";
import { markSourceSchema } from "./mark-schema";
import { UNSET } from "./mark-values";
import { userMarks, type UserMark } from "./table";

type NewMark = Omit<UserMark, "id">;

const listMarks = (db: Connection, fileId: FileId): UserMark[] =>
  db.select().from(userMarks).where(eq(userMarks.fileId, fileId)).all();

const listStretches = (db: Connection, fileId: FileId) =>
  db
    .select({ end: moments.end, id: moments.id, start: moments.start })
    .from(moments)
    .where(eq(moments.fileId, fileId))
    .all();

/** Writes what the marks of a file say into its moments. Runs after every change of either. */
export const applyMarks = (db: Connection, fileId: FileId): void => {
  const stretches = listStretches(db, fileId);
  const ofFile = db.select({ id: moments.id }).from(moments).where(eq(moments.fileId, fileId));
  db.delete(labels)
    .where(and(inArray(labels.momentId, ofFile), inArray(labels.source, markSourceSchema.options)))
    .run();
  db.update(moments)
    .set({ isFavorite: false, isHidden: false })
    .where(eq(moments.fileId, fileId))
    .run();
  for (const { mark, moment } of newestMarks(listMarks(db, fileId), stretches)) {
    const { group, source, value } = mark;
    if (value === UNSET) {
      continue;
    }
    if (group === "favorite" || group === "hidden") {
      const change = group === "favorite" ? { isFavorite: true } : { isHidden: true };
      db.update(moments).set(change).where(eq(moments.id, moment.id)).run();
      continue;
    }
    db.insert(labels)
      .values({
        group: labelGroupSchema.parse(group),
        momentId: moment.id,
        source,
        value: labelValueSchema.parse(value),
      })
      .run();
  }
};

const insertMark = (db: Connection, mark: NewMark): number => {
  const { end, fileId, group, source, start } = mark;
  // Not changed in place, because a newer mark needs a higher id.
  // shortcut: the same stretch keeps only its last mark, so undoing a second "hide the whole file"
  // does not bring back the first. Keep the old rows when a longer undo is needed.
  db.delete(userMarks)
    .where(
      and(
        eq(userMarks.fileId, fileId),
        eq(userMarks.start, start),
        eq(userMarks.end, end),
        eq(userMarks.group, group),
        eq(userMarks.source, source),
      ),
    )
    .run();
  return db.insert(userMarks).values(mark).returning({ id: userMarks.id }).get().id;
};

/** Saves marks of one file, and returns their ids. They count more than all marks from before. */
export const saveMarks = (db: Connection, fileId: FileId, marks: readonly NewMark[]): number[] => {
  const ids = marks.map((mark) => insertMark(db, mark));
  applyMarks(db, fileId);
  return ids;
};

/** A copy has no moments of its own, so what was said about it belongs to its main file. */
export const moveMarks = (db: Connection, from: FileId, to: FileId): void => {
  const moving = listMarks(db, from);
  if (moving.length === 0) {
    return;
  }
  // Those of the main file are saved again too, so that the newest of both counts.
  const inOrder = [...moving, ...listMarks(db, to)].toSorted((one, other) => one.id - other.id);
  db.delete(userMarks).where(eq(userMarks.fileId, from)).run();
  applyMarks(db, from);
  saveMarks(
    db,
    to,
    inOrder.map(({ end, group, source, start, value }) => ({
      end,
      fileId: to,
      group,
      source,
      start,
      value,
    })),
  );
};

/** Marks of the user on a part that their file no longer has, because it became shorter. */
export const listLostMarks = (db: Connection) => {
  const found = db
    .select({
      end: userMarks.end,
      fileId: userMarks.fileId,
      folder: files.folder,
      group: userMarks.group,
      id: userMarks.id,
      name: files.name,
      root: sources.path,
      start: userMarks.start,
      value: userMarks.value,
    })
    .from(userMarks)
    .innerJoin(files, eq(files.id, userMarks.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(and(eq(userMarks.source, "user"), ne(userMarks.value, UNSET)))
    .orderBy(sources.path, files.folder, files.name, userMarks.start)
    .all();
  return [...Map.groupBy(found, ({ fileId }) => fileId)].flatMap(([fileId, marks]) => {
    const stretches = listStretches(db, fileId);
    // Without moments the file is waiting for its split, and nothing is lost yet.
    return stretches.length === 0
      ? []
      : marks.filter((mark) => momentsOf(mark, stretches).length === 0);
  });
};

/** Afterwards the marks from before count again. */
export const deleteMark = (db: Connection, id: number): void => {
  const mark = db.delete(userMarks).where(eq(userMarks.id, id)).returning().get();
  if (mark) {
    applyMarks(db, mark.fileId);
  }
};
