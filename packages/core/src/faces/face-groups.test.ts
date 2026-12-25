import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase, type Database } from "@packages/db/database";
import { FACE_VECTOR_LENGTH, faceIdSchema, faceVectorSchema } from "@packages/db/faces/face-schema";
import { assignFaces, createPerson, listPeople, replaceFaces } from "@packages/db/faces/query";
import { fileIdSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { insertFiles } from "@packages/db/files/query";
import { insertSource } from "@packages/db/sources/query";
import { createFaceGroups } from "./face-groups";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../../db/migrations");
const ID = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");
const LOOK = new Uint8Array(new Float32Array(FACE_VECTOR_LENGTH).fill(0.1).buffer);

let folder: string;
let db: Database;

/** Two groups of one face each, which look alike. */
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "shotjay-groups-"));
  db = openDatabase(path.join(folder, "test.sqlite"), MIGRATIONS);
  const sourceId = insertSource(db, "/footage").id;
  const file = { folder: "", id: ID, isMissing: false, kind: "video" as const, sourceId };
  insertFiles(db, [{ ...file, modifiedAt: new Date(0), name: "a.mp4", size: 1 }]);
  const faces = [1000, 9000].map((at) => ({
    at: millisecondsSchema.parse(at),
    height: 0.2,
    id: faceIdSchema.parse(crypto.randomUUID()),
    score: 0.9,
    sharpness: 50,
    side: 100,
    turn: 0,
    vector: faceVectorSchema.parse(LOOK),
    width: 0.2,
    x: 0.4,
    y: 0.4,
  }));
  replaceFaces(db, ID, faces, () => true);
  for (const face of faces) {
    assignFaces(db, [face.id], createPerson(db));
  }
});

afterEach(() => {
  closeDatabase(db);
  rmSync(folder, { recursive: true });
});

describe("finish", () => {
  it("lets the caller go on before it works, and counts when it is done", async () => {
    const groups = createFaceGroups(db);
    const done = groups.finish(() => false);
    expect(listPeople(db)).toHaveLength(2);
    expect(groups.finishedCount()).toBe(0);
    await done;
    expect(listPeople(db)).toHaveLength(1);
    expect(groups.finishedCount()).toBe(1);
  });

  it("leaves a library alone that was closed in the meantime", async () => {
    const groups = createFaceGroups(db);
    await groups.finish(() => true);
    expect(listPeople(db)).toHaveLength(2);
    expect(groups.finishedCount()).toBe(0);
  });
});
