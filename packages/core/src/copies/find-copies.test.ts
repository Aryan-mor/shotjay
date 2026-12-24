import { describe, expect, it } from "vitest";
import type { CopyCandidate } from "@packages/db/copies/query";
import { fileIdSchema, millisecondsSchema, type FileId } from "@packages/db/files/file-schema";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { findCopies } from "./find-copies";

const SOURCE = sourceIdSchema.parse("00000000-0000-4000-8000-000000000000");

const idOf = (index: number): FileId =>
  fileIdSchema.parse(`00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);

const file = (index: number, place: string, change: Partial<CopyCandidate> = {}): CopyCandidate => {
  const slash = place.lastIndexOf("/");
  return {
    copyOf: null,
    duration: millisecondsSchema.parse(5000),
    fingerprint: `content of ${place}`,
    folder: place.slice(0, Math.max(slash, 0)),
    hasMoments: false,
    id: idOf(index),
    isHere: true,
    isStarted: true,
    name: place.slice(slash + 1),
    sourceId: SOURCE,
    ...change,
  };
};

const copiesOf = (...files: CopyCandidate[]): [FileId, FileId][] => [...findCopies(files)];

describe("findCopies", () => {
  it("takes the first of several equal files as the main one", () => {
    const same = { fingerprint: "same" };
    expect(copiesOf(file(1, "a.mp4", same), file(2, "b.mp4", same), file(3, "c.mp4"))).toEqual([
      [idOf(2), idOf(1)],
    ]);
  });

  it("prefers a file that has moments, and then one that is here", () => {
    const same = { fingerprint: "same" };
    expect(
      copiesOf(file(1, "a.mp4", same), file(2, "b.mp4", { ...same, hasMoments: true })),
    ).toEqual([[idOf(1), idOf(2)]]);
    expect(copiesOf(file(1, "a.mp4", { ...same, isHere: false }), file(2, "b.mp4", same))).toEqual([
      [idOf(1), idOf(2)],
    ]);
  });

  it("finds the small versions of Sony clips, next to the clips or to their folder", () => {
    expect(copiesOf(file(1, "day/C0001.MP4"), file(2, "day/SUB/C0001S03.MP4"))).toEqual([
      [idOf(2), idOf(1)],
    ]);
    expect(copiesOf(file(1, "M4ROOT/SUB/C0001S03.MP4"), file(2, "M4ROOT/CLIP/C0001.MP4"))).toEqual([
      [idOf(1), idOf(2)],
    ]);
  });

  it("keeps a small version whose clip is not there or has another length", () => {
    const longer = { duration: millisecondsSchema.parse(5200) };
    expect(copiesOf(file(1, "day/SUB/C0001S03.MP4"))).toEqual([]);
    expect(copiesOf(file(1, "day/C0001.MP4", longer), file(2, "day/SUB/C0001S03.MP4"))).toEqual([]);
    expect(copiesOf(file(1, "day/C0001.MP4"), file(2, "day/other/C0001S03.MP4"))).toEqual([]);
  });

  it("points copies of a small version and of its clip to the same file", () => {
    const clip = { fingerprint: "clip" };
    const small = { fingerprint: "small" };
    const files = [
      file(1, "a/C0001.MP4", clip),
      file(2, "a/SUB/C0001S03.MP4", small),
      file(3, "b/C0001.MP4", clip),
      file(4, "b/SUB/C0001S03.MP4", small),
    ];
    expect(copiesOf(...files)).toEqual([
      [idOf(2), idOf(1)],
      [idOf(3), idOf(1)],
      [idOf(4), idOf(1)],
    ]);
  });
});
