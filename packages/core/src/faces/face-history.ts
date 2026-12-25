import type { Database } from "@packages/db/database";
import type { FaceId, PersonId } from "@packages/db/faces/face-schema";
import { listMarks, removeMarks, saveMark, type FaceMark } from "@packages/db/faces/marks";
import {
  assignFaces,
  ensurePerson,
  findFaces,
  findPerson,
  savePerson,
} from "@packages/db/faces/query";
import type { FileId } from "@packages/db/files/file-schema";

interface Before {
  faces: ReturnType<typeof findFaces>;
  /** The files whose marks can change, all of them in `marks`. */
  files: Set<FileId>;
  marks: FaceMark[];
  people: NonNullable<ReturnType<typeof findPerson>>[];
}

export type FaceHistory = ReturnType<typeof createFaceHistory>;

/** Keeps what was true before the last change of the user, so that it can be taken back. */
export const createFaceHistory = () => {
  let last: Before | undefined;
  return {
    forget: (): void => {
      last = undefined;
    },
    /** Call before the change, with everything that it touches. */
    remember: (db: Database, faceIds: readonly FaceId[], personIds: readonly PersonId[]): void => {
      const faces = findFaces(db, faceIds);
      // A join also rewrites what was said about these people in other files.
      const about = listMarks(db).filter(({ personId }) => personIds.includes(personId));
      const files = new Set([...faces, ...about].map(({ fileId }) => fileId));
      last = {
        faces,
        files,
        marks: [...files].flatMap((file) => listMarks(db, file)),
        people: personIds.flatMap((id) => findPerson(db, id) ?? []),
      };
    },
    /** False when there is nothing to take back. */
    undo: (db: Database): boolean => {
      const before = last;
      if (!before) {
        return false;
      }
      db.transaction((tx) => {
        for (const { id, isHidden, name } of before.people) {
          ensurePerson(tx, id);
          savePerson(tx, id, { isHidden, name });
        }
        for (const { id, isConfirmed, personId } of before.faces) {
          if (personId) {
            ensurePerson(tx, personId);
          }
          assignFaces(tx, [id], personId, isConfirmed);
        }
        for (const file of before.files) {
          removeMarks(tx, file);
        }
        for (const { at, fileId, isPerson, personId, x, y } of before.marks) {
          ensurePerson(tx, personId);
          saveMark(tx, { at, fileId, height: 0, width: 0, x, y }, personId, isPerson);
        }
      });
      last = undefined;
      return true;
    },
  };
};
