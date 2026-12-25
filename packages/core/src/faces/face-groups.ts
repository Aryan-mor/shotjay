import { setImmediate as nextTurn } from "node:timers/promises";
import type { Database } from "@packages/db/database";
import {
  faceIdSchema,
  personIdSchema,
  type FaceId,
  type PersonId,
} from "@packages/db/faces/face-schema";
import { isMarkOf, listMarks, type FaceMark, type FaceRow } from "@packages/db/faces/marks";
import {
  assignFaces,
  ensurePerson,
  findFaces,
  listFileFaces,
  listGroupedFaces,
  listNamedPeople,
  listUngroupedFaces,
  mergePeople,
  removeEmptyPeople,
} from "@packages/db/faces/query";
import type { FileId } from "@packages/db/files/file-schema";
import {
  groupFaces,
  guessSamePeople,
  isAlike,
  joinGroups,
  type FaceGroup,
  type FaceToGroup,
} from "@packages/vision/faces/group-faces";

/** So many faces are grouped before the app can do something else. */
const FACES_AT_ONCE = 500;

const numbersOf = (vector: Uint8Array): Float32Array => new Float32Array(vector.slice().buffer);

/** `isAlike` for vectors as they are saved. */
export const areSavedAlike = (one: Uint8Array, other: Uint8Array): boolean =>
  isAlike(numbersOf(one), numbersOf(other));

const pictureOf = ({ at, fileId }: { at: number; fileId: FileId }): string => `${fileId}:${at}`;

const toGroup = (face: FaceRow, marks: readonly FaceMark[]): FaceToGroup => ({
  id: face.id,
  not: new Set(
    marks
      .filter((mark) => !mark.isPerson && mark.fileId === face.fileId && isMarkOf(mark, face))
      .map(({ personId }) => personId),
  ),
  picture: pictureOf(face),
  score: face.score,
  sharpness: face.sharpness,
  side: face.side,
  turn: face.turn,
  vector: numbersOf(face.vector),
});

/** The groups as they are saved. A person the user touched has a name, so that two are never joined. */
const readGroups = (db: Database): FaceGroup[] => {
  const groups = new Map<string, FaceGroup>();
  const groupOfFace = new Map<FaceId, FaceGroup>();
  for (const face of listGroupedFaces(db)) {
    const { at, fileId, id, isConfirmed, isHidden, name, personId, vector } = face;
    const numbers = numbersOf(vector);
    let group = groups.get(personId);
    if (!group) {
      group = {
        faces: [],
        id: personId,
        isHidden,
        not: new Set(),
        pictures: new Set(),
        sum: new Float32Array(numbers.length),
      };
      groups.set(personId, group);
    }
    group.faces.push(id);
    group.pictures.add(pictureOf({ at, fileId }));
    // Not `entries()`: that is millions of iterator steps in a large library.
    for (let index = 0; index < numbers.length; index += 1) {
      group.sum[index] = (group.sum[index] ?? 0) + (numbers[index] ?? 0);
    }
    group.name ??= name || (isConfirmed ? personId : undefined);
    groupOfFace.set(id, group);
  }
  // "Not this person" also means that the group the face went to is someone else.
  const marks = listMarks(db).filter(({ isPerson }) => !isPerson);
  for (const fileId of new Set(marks.map((mark) => mark.fileId))) {
    for (const face of listFileFaces(db, fileId)) {
      const own = marks.filter((mark) => mark.fileId === fileId && isMarkOf(mark, face));
      for (const { personId } of own) {
        groupOfFace.get(face.id)?.not.add(personId);
      }
    }
  }
  return [...groups.values()];
};

export type FaceGroups = ReturnType<typeof createFaceGroups>;

/** Puts new faces into groups of the same person, a little at a time. */
export const createFaceGroups = (db: Database) => {
  let kept: FaceGroup[] | undefined;
  let finished = 0;

  const save = (groups: readonly FaceGroup[], added: ReadonlySet<string>): void => {
    db.transaction((tx) => {
      for (const group of groups) {
        const own = group.faces.filter((face) => added.has(face));
        if (own.length > 0) {
          const person = personIdSchema.parse(group.id);
          ensurePerson(tx, person);
          assignFaces(
            tx,
            own.map((face) => faceIdSchema.parse(face)),
            person,
          );
        }
      }
    });
  };

  const add = (rows: readonly FaceRow[]): void => {
    if (rows.length === 0) {
      return;
    }
    const marks = listMarks(db);
    kept ??= readGroups(db);
    groupFaces(
      rows.map((face) => toGroup(face, marks)),
      kept,
    );
    save(kept, new Set(rows.map(({ id }) => id)));
  };

  return {
    addFile: (fileId: FileId): void => {
      add(listUngroupedFaces(db, fileId));
    },
    /**
     * For when all files are done: faces that fitted nowhere are tried again, and groups that are
     * alike are joined. Stops when the library is closed.
     */
    finish: async (isClosed: () => boolean): Promise<void> => {
      // Opening a library must not wait for this.
      await nextTurn();
      if (isClosed()) {
        return;
      }
      const left = listUngroupedFaces(db);
      for (let start = 0; start < left.length && !isClosed(); start += FACES_AT_ONCE) {
        const ids = left.slice(start, start + FACES_AT_ONCE).map(({ id }) => id);
        // Read again, because the user can have said something in the meantime.
        add(findFaces(db, ids).filter(({ personId }) => personId === null));
        await nextTurn();
      }
      if (isClosed()) {
        return;
      }
      // shortcut: one block, about 1 s after a large first grouping. A pause before the save would let
      // it undo what the user just said, so move it to a worker if it is felt.
      const joined = joinGroups(readGroups(db));
      db.transaction((tx) => {
        for (const [from, into] of joined) {
          mergePeople(tx, personIdSchema.parse(from), personIdSchema.parse(into));
        }
        removeEmptyPeople(tx);
      });
      kept = undefined;
      finished += 1;
    },
    /** How often `finish` got to its end, so that a screen knows when to ask for guesses again. */
    finishedCount: (): number => finished,
    /** Groups that may be the same person, to ask the user about. */
    guess: (): { into: PersonId; one: PersonId }[] => {
      const named = new Set<string>(listNamedPeople(db).map(({ id }) => id));
      return guessSamePeople(readGroups(db), named).map(({ into, one }) => ({
        into: personIdSchema.parse(into),
        one: personIdSchema.parse(one),
      }));
    },
    /** Faces or people were changed by someone else. */
    forget: (): void => {
      kept = undefined;
    },
  };
};
