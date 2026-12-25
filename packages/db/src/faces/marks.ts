import { eq } from "drizzle-orm";
import type { Connection } from "../database";
import type { FileId } from "../files/file-schema";
import type { PersonId } from "./face-schema";
import { faceMarks, type faces } from "./table";

export type FaceRow = typeof faces.$inferSelect;
export type FaceMark = typeof faceMarks.$inferSelect;

/** A new split moves the pictures of a moment a little. */
const NEAR_IN_TIME = 1000;

type Place = Pick<FaceRow, "at" | "height" | "width" | "x" | "y">;

/** A mark is about a face when it was made in about the same picture, inside its box. */
export const isMarkOf = (mark: FaceMark, { at, height, width, x, y }: Place): boolean =>
  Math.abs(mark.at - at) <= NEAR_IN_TIME &&
  Math.abs(mark.x - (x + width / 2)) < width / 2 &&
  Math.abs(mark.y - (y + height / 2)) < height / 2;

export const listMarks = (db: Connection, fileId?: FileId): FaceMark[] =>
  db
    .select()
    .from(faceMarks)
    .where(fileId ? eq(faceMarks.fileId, fileId) : undefined)
    .all();

/** Remembers that a face is a person, or is not. A newer word replaces an older one. */
export const saveMark = (
  db: Connection,
  face: Place & { fileId: FileId },
  personId: PersonId,
  isPerson: boolean,
): void => {
  const mark = {
    at: face.at,
    fileId: face.fileId,
    isPerson,
    personId,
    x: face.x + face.width / 2,
    y: face.y + face.height / 2,
  };
  db.insert(faceMarks)
    .values(mark)
    .onConflictDoUpdate({
      set: { isPerson },
      target: [faceMarks.fileId, faceMarks.at, faceMarks.x, faceMarks.y, faceMarks.personId],
    })
    .run();
};

export const removeMarks = (db: Connection, fileId: FileId): void => {
  db.delete(faceMarks).where(eq(faceMarks.fileId, fileId)).run();
};
