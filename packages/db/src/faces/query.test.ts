import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase, type Database } from "../database";
import { fileIdSchema, millisecondsSchema } from "../files/file-schema";
import { insertFiles } from "../files/query";
import { insertSource } from "../sources/query";
import { FACE_VECTOR_BYTES, faceIdSchema, faceVectorSchema, type PersonId } from "./face-schema";
import { listMarks, saveMark } from "./marks";
import {
  assignFaces,
  createPerson,
  listFileFaces,
  removeRejections,
  replaceFaces,
  savePerson,
} from "./query";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../migrations");
const ID = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");

/** A face in the same spot every time. `who` stands for how it looks. */
const face = (at: number, who: number) => ({
  at: millisecondsSchema.parse(at),
  height: 0.2,
  id: faceIdSchema.parse(crypto.randomUUID()),
  score: 0.9,
  sharpness: 50,
  side: 100,
  turn: 0,
  vector: faceVectorSchema.parse(new Uint8Array(FACE_VECTOR_BYTES).fill(who)),
  width: 0.2,
  x: 0.4,
  y: 0.4,
});

const isAlike = (one: Uint8Array, other: Uint8Array): boolean => one[0] === other[0];

let folder: string;
let db: Database;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "shotjay-faces-"));
  db = openDatabase(path.join(folder, "test.sqlite"), MIGRATIONS);
  const sourceId = insertSource(db, "/footage").id;
  const file = { folder: "", id: ID, isMissing: false, kind: "video" as const, sourceId };
  insertFiles(db, [{ ...file, modifiedAt: new Date(0), name: "a.mp4", size: 1 }]);
});

afterEach(() => {
  closeDatabase(db);
  rmSync(folder, { recursive: true });
});

const named = (name: string, at: number, who: number): PersonId => {
  const id = createPerson(db);
  savePerson(db, id, { name });
  const before = face(at, who);
  replaceFaces(db, ID, [...listFileFaces(db, ID), before], isAlike);
  assignFaces(db, [before.id], id);
  return id;
};

const peopleAt = () =>
  listFileFaces(db, ID)
    .toSorted((one, other) => one.at - other.at)
    .map(({ personId }) => personId);

describe("removeRejections", () => {
  it("keeps what was said about another face that was in the same place", () => {
    const ann = named("Ann", 5500, 2);
    const other = face(5000, 1);
    replaceFaces(db, ID, [...listFileFaces(db, ID), other], isAlike);
    saveMark(db, { ...other, fileId: ID }, ann, false);
    removeRejections(db, [ann]);
    expect(listMarks(db)).toHaveLength(1);
  });
});

describe("replaceFaces", () => {
  it("does not hand a name over to another face across a cut", () => {
    const ann = named("Ann", 5000, 1);
    const bob = named("Bob", 5500, 2);
    replaceFaces(db, ID, [face(5000, 1), face(5500, 2), face(5900, 3)], isAlike);
    expect(peopleAt()).toEqual([ann, bob, null]);
  });

  it("takes the face that is nearest in time when two look alike", () => {
    const ann = named("Ann", 5000, 1);
    const twin = named("Twin", 5500, 1);
    replaceFaces(db, ID, [face(5000, 1), face(5500, 1)], isAlike);
    expect(peopleAt()).toEqual([ann, twin]);
  });

  it("takes what was said nearest in time", () => {
    const ann = createPerson(db);
    const bob = createPerson(db);
    saveMark(db, { ...face(5000, 1), fileId: ID }, ann, true);
    saveMark(db, { ...face(5500, 2), fileId: ID }, bob, true);
    replaceFaces(db, ID, [face(5000, 1), face(5500, 2)], isAlike);
    expect(peopleAt()).toEqual([ann, bob]);
  });

  const confirmed = () => {
    const ann = createPerson(db);
    const bob = createPerson(db);
    saveMark(db, { ...face(5000, 1), fileId: ID }, ann, true);
    saveMark(db, { ...face(6000, 2), fileId: ID }, bob, true);
    replaceFaces(db, ID, [face(5000, 1), face(6000, 2)], isAlike);
    return ann;
  };

  it("does not apply what was said about someone else after the pictures moved", () => {
    const ann = confirmed();
    replaceFaces(db, ID, [face(5600, 1)], isAlike);
    expect(peopleAt()).toEqual([ann]);
    // And again, now that the old faces are gone.
    replaceFaces(db, ID, [face(5600, 1)], isAlike);
    expect(peopleAt()).toEqual([ann]);
  });

  it("does not confirm a stranger", () => {
    confirmed();
    replaceFaces(db, ID, [face(5600, 3)], isAlike);
    expect(peopleAt()).toEqual([null]);
    // And again, now that the old faces are gone.
    replaceFaces(db, ID, [face(5600, 3)], isAlike);
    expect(peopleAt()).toEqual([null]);
  });

  it("keeps what was said about the same picture, even if the face now looks different", () => {
    const ann = confirmed();
    replaceFaces(db, ID, [face(5000, 3)], isAlike);
    expect(peopleAt()).toEqual([ann]);
  });
});
