import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "./database";
import { fileIdSchema, frameRateSchema, millisecondsSchema } from "./files/file-schema";
import { findFile, insertFiles } from "./files/query";
import { insertSource } from "./sources/query";

const MIGRATIONS = path.resolve(import.meta.dirname, "../migrations");

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "shotjay-db-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

describe("openDatabase", () => {
  it("names the file and the reason when the file is not a database", () => {
    const file = path.join(folder, "broken.sqlite");
    writeFileSync(file, "this is not a database ".repeat(400));
    expect(() => openDatabase(file, MIGRATIONS)).toThrow(/broken\.sqlite\n.*not a database/);
  });

  it("gives back the same values after it is closed and opened again", () => {
    const file = path.join(folder, "test.sqlite");
    const id = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");
    const values = {
      duration: millisecondsSchema.parse(37_600_000),
      frameRate: frameRateSchema.parse("60000/1001"),
      modifiedAt: new Date("2024-05-01T08:00:00.123Z"),
      name: "فیلم.mp4",
      size: 48_000_000_000,
    };
    const first = openDatabase(file, MIGRATIONS);
    const { id: sourceId } = insertSource(first, "/footage");
    insertFiles(first, [{ ...values, folder: "", id, isMissing: false, kind: "video", sourceId }]);
    closeDatabase(first);

    const second = openDatabase(file, MIGRATIONS);
    expect(findFile(second, id)).toMatchObject(values);
    closeDatabase(second);
  });
});
