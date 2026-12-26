import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "@packages/db/database";
import { FACE_VECTOR_BYTES, faceVectorSchema } from "@packages/db/faces/face-schema";
import { listMarks, saveMark } from "@packages/db/faces/marks";
import { createPerson, mergePeople } from "@packages/db/faces/query";
import { fileIdSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { insertFiles } from "@packages/db/files/query";
import { insertSource } from "@packages/db/sources/query";
import { createFaceHistory } from "./face-history";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../../db/migrations");
const ID = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");

describe("face history", () => {
  it("keeps how a face looked when a join is taken back", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "shotjay-history-"));
    const db = openDatabase(path.join(folder, "test.sqlite"), MIGRATIONS);
    const sourceId = insertSource(db, "/footage").id;
    const file = { folder: "", id: ID, isMissing: false, kind: "video" as const, sourceId };
    insertFiles(db, [{ ...file, modifiedAt: new Date(0), name: "a.mp4", size: 1 }]);
    const [from, into] = [createPerson(db), createPerson(db)];
    const vector = faceVectorSchema.parse(new Uint8Array(FACE_VECTOR_BYTES).fill(7));
    const at = millisecondsSchema.parse(5000);
    saveMark(db, { at, fileId: ID, height: 0.2, vector, width: 0.2, x: 0.4, y: 0.4 }, from, true);
    const before = listMarks(db);

    const history = createFaceHistory();
    history.remember(db, [], [from, into]);
    mergePeople(db, from, into);
    history.undo(db);

    expect(listMarks(db)).toEqual(before);
    closeDatabase(db);
    rmSync(folder, { recursive: true });
  });
});
