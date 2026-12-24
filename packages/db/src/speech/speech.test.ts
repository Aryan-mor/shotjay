import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase, type Database } from "../database";
import { fileIdSchema, millisecondsSchema } from "../files/file-schema";
import { insertFiles } from "../files/query";
import { deleteSource, insertSource } from "../sources/query";
import { listSpeech, markSentence, matchSentences, replaceSpeech } from "./query";
import type { Sentence } from "./speech-schema";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../migrations");
const ID = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");
const WHOLE = { end: millisecondsSchema.parse(60_000), start: millisecondsSchema.parse(0) };
const same = (text: string): string => text;

const said = (start: number, text: string): Sentence => ({
  language: "en",
  words: [{ end: start + 1, start, text }],
});

let folder: string;
let db: Database;
let sourceId: ReturnType<typeof insertSource>["id"];

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "shotjay-speech-"));
  db = openDatabase(path.join(folder, "test.sqlite"), MIGRATIONS);
  sourceId = insertSource(db, "/footage").id;
  const file = { folder: "", id: ID, isMissing: false, kind: "video" as const, sourceId };
  insertFiles(db, [{ ...file, modifiedAt: new Date(0), name: "a.mp4", size: 1 }]);
});

afterEach(() => {
  closeDatabase(db);
  rmSync(folder, { recursive: true });
});

describe("speech", () => {
  it("finds the beginning of a word, and forgets it with its file", () => {
    replaceSpeech(db, ID, [said(1, "welcome"), said(5, "goodbye")], same);
    expect(matchSentences(db, '"wel"*', 10)).toHaveLength(1);
    deleteSource(db, sourceId);
    expect(matchSentences(db, '"wel"*', 10)).toEqual([]);
  });

  it("keeps a correction over a new run", () => {
    replaceSpeech(db, ID, [said(1, "wrong")], same);
    const [heard] = listSpeech(db, ID, WHOLE);
    if (!heard) {
      throw new Error("Nothing was saved");
    }
    markSentence(db, heard, { isConfirmed: true, language: "en", text: "right" }, same);
    replaceSpeech(db, ID, [said(1.1, "wrong"), said(5, "more")], same);
    expect(listSpeech(db, ID, WHOLE).map(({ text }) => text)).toEqual(["right", "more"]);
    expect(matchSentences(db, '"wrong"', 10)).toEqual([]);
  });
});
