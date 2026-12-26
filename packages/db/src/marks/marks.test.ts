import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase, type Database } from "../database";
import { fileIdSchema, millisecondsSchema } from "../files/file-schema";
import { insertFiles } from "../files/query";
import { pictureSetSchema } from "../moments/moment-schema";
import { countMoments, findMoments, readMoments, replaceMoments } from "../moments/query";
import { replaceLabels } from "../moments/vector-query";
import { insertSource } from "../sources/query";
import { FLAG_ON, UNSET } from "./mark-values";
import { deleteMark, listLostMarks, moveMarks, saveMarks } from "./query";
import type { UserMark } from "./table";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../migrations");
const ID = fileIdSchema.parse("0b9f4d5e-3c1a-4c57-9f0e-2d7b8a6c5e41");
const OTHER = fileIdSchema.parse("7c1d2f3a-58b6-4e09-8a7d-1f2e3d4c5b6a");

type Said = Pick<UserMark, "group" | "value"> & Partial<Pick<UserMark, "source">>;

let folder: string;
let db: Database;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "shotjay-marks-"));
  db = openDatabase(path.join(folder, "test.sqlite"), MIGRATIONS);
  const sourceId = insertSource(db, "/footage").id;
  const file = { folder: "", isMissing: false, kind: "video" as const, sourceId };
  const rest = { modifiedAt: new Date(0), size: 1 };
  insertFiles(db, [
    { ...file, ...rest, id: ID, name: "a.mp4" },
    { ...file, ...rest, id: OTHER, name: "b.mp4" },
  ]);
});

afterEach(() => {
  closeDatabase(db);
  rmSync(folder, { recursive: true });
});

/** Splits a file at these seconds. */
const split = (seconds: readonly number[], fileId = ID): void => {
  const times = seconds.map((second) => millisecondsSchema.parse(second * 1000));
  const found = times.slice(1).map((end, index) => {
    const from = times[index] ?? end;
    return { end, pictures: [from], scores: null, start: from };
  });
  replaceMoments(db, fileId, pictureSetSchema.parse(crypto.randomUUID()), found);
};

const say = (from: number, to: number, said: Said, fileId = ID): number => {
  const { group, source = "user", value } = said;
  const start = millisecondsSchema.parse(from * 1000);
  const end = millisecondsSchema.parse(to * 1000);
  const [id = 0] = saveMarks(db, fileId, [{ end, fileId, group, source, start, value }]);
  return id;
};

const readAll = (onlyHidden = false) =>
  readMoments(db, findMoments(db, { onlyHidden, order: "place" })).toSorted(
    (one, other) => one.start - other.start,
  );

const startsOf = (moments: ReturnType<typeof readAll>): number[] =>
  moments.map(({ start }) => start / 1000);

const favorites = (): number[] => startsOf(readAll().filter(({ isFavorite }) => isFavorite));

describe("marks", () => {
  it("are on the right moments after another split", () => {
    split([0, 3, 6, 9]);
    say(3, 6, { group: "favorite", value: FLAG_ON });
    expect(favorites()).toEqual([3]);
    split([0, 2.8, 4.4, 6.1, 9]);
    expect(favorites()).toEqual([2.8, 4.4]);
    split([0, 9]);
    expect(favorites()).toEqual([0]);
  });

  it("hide a whole file, except for a moment that is shown again", () => {
    split([0, 3, 6, 9]);
    say(0, 9, { group: "hidden", value: FLAG_ON });
    expect(readAll()).toEqual([]);
    say(3, 6, { group: "hidden", value: UNSET });
    expect(startsOf(readAll())).toEqual([3]);
    split([0, 1, 3, 6, 9]);
    expect(startsOf(readAll())).toEqual([3]);
    expect(startsOf(readAll(true))).toEqual([0, 1, 6]);
    expect(countMoments(db, {}).total).toBe(1);
  });

  it("count again when a newer one is deleted", () => {
    split([0, 3, 6]);
    say(3, 6, { group: "hidden", value: FLAG_ON });
    const whole = say(0, 6, { group: "hidden", value: FLAG_ON });
    deleteMark(db, whole);
    expect(startsOf(readAll())).toEqual([0]);
    expect(startsOf(readAll(true))).toEqual([3]);
  });

  it("show a moment of a hidden file after it was hidden and shown again", () => {
    split([0, 3, 6]);
    say(0, 6, { group: "hidden", value: FLAG_ON });
    for (const value of [UNSET, FLAG_ON, UNSET] as const) {
      say(3, 6, { group: "hidden", value });
      expect(startsOf(readAll())).toEqual(value === UNSET ? [3] : []);
    }
  });

  it("do not come back after they were removed", () => {
    split([0, 3, 6]);
    say(0, 6, { group: "favorite", value: FLAG_ON });
    say(0, 3, { group: "favorite", value: UNSET });
    split([0, 3, 6]);
    expect(favorites()).toEqual([3]);
    say(0, 6, { group: "favorite", value: UNSET });
    say(0, 6, { group: "favorite", value: FLAG_ON });
    expect(favorites()).toEqual([0, 3]);
  });

  it("follow the order of the sources", () => {
    split([0, 3]);
    const [moment] = readAll();
    if (!moment) {
      throw new Error("There is no moment");
    }
    replaceLabels(db, moment.id, "local", { place: "indoor" });
    replaceLabels(db, moment.id, "ai", { place: "outdoor" });
    expect(readAll()[0]).toMatchObject({ labels: { place: "outdoor" } });

    say(0, 3, { group: "place", value: "none" });
    say(0, 3, { group: "place", source: "agent", value: "indoor" });
    replaceLabels(db, moment.id, "ai", { place: "outdoor" });
    expect(readAll()[0]).toMatchObject({ labelSources: { place: "user" }, labels: {} });
    expect(countMoments(db, { place: "indoor" }).total).toBe(0);
    expect(countMoments(db, { place: "outdoor" }).total).toBe(0);

    say(0, 3, { group: "place", value: UNSET });
    expect(countMoments(db, { place: "indoor" }).total).toBe(1);
    expect(readAll()[0]).toMatchObject({ labelSources: { place: "agent" } });
  });

  it("are listed when their part of the file is gone, but not before the new split", () => {
    split([0, 3, 6]);
    say(3, 6, { group: "mood", value: "calm" });
    split([]);
    expect(listLostMarks(db)).toEqual([]);
    split([0, 2]);
    expect(listLostMarks(db)).toMatchObject([{ group: "mood", name: "a.mp4", value: "calm" }]);
    split([0, 3, 6]);
    expect(listLostMarks(db)).toEqual([]);
    expect(countMoments(db, { mood: "calm" }).total).toBe(1);
  });

  it("go to the main file when theirs becomes a copy", () => {
    split([0, 3]);
    split([0, 3], OTHER);
    say(0, 3, { group: "favorite", value: FLAG_ON });
    say(0, 3, { group: "mood", value: "sad" });
    say(0, 3, { group: "mood", value: "calm" }, OTHER);
    moveMarks(db, ID, OTHER);
    const [main] = readAll().filter(({ fileId }) => fileId === OTHER);
    const [copy] = readAll().filter(({ fileId }) => fileId === ID);
    // Of the two moods, the newer one counts.
    expect(main).toMatchObject({ isFavorite: true, labels: { mood: "calm" } });
    expect(copy).toMatchObject({ isFavorite: false, labels: {} });
  });
});
