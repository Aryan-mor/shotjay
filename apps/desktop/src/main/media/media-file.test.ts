import path from "node:path";
import { describe, expect, it } from "vitest";
import { draftUrl, faceUrl, previewUrl, thumbnailUrl } from "../../shared/media-url";
import { mediaFile, parseRange } from "./media-file";

const LIBRARY = path.resolve("library");
const FILE = "6d1b5c1e-6c1f-4b0e-9a4e-0f6f6f1f7a10";
const SET = "0b8a4ff0-5916-474b-b12f-e938d1acc1f5";

describe("mediaFile", () => {
  it("finds thumbnails and previews", () => {
    expect(mediaFile(thumbnailUrl(FILE, SET, 1500), LIBRARY)).toBe(
      path.join(LIBRARY, "thumbs", FILE, SET, "1500.jpg"),
    );
    expect(mediaFile(previewUrl(`${FILE}.mp4`), LIBRARY)).toBe(
      path.join(LIBRARY, "cache", "previews", `${FILE}.mp4`),
    );
  });

  it("finds the drafts of films", () => {
    expect(mediaFile(draftUrl(FILE, 2), LIBRARY)).toBe(
      path.join(LIBRARY, "cache", "films", `${FILE}.mp4`),
    );
  });

  it("finds the pictures of faces", () => {
    expect(mediaFile(faceUrl(FILE, SET), LIBRARY)).toBe(
      path.join(LIBRARY, "faces", FILE, `${SET}.jpg`),
    );
  });

  it.each([
    "/library.sqlite",
    `/faces/${FILE}/../../library.sqlite`,
    `/faces/${FILE}/picture.jpg`,
    "/thumbs/../library.sqlite",
    `/thumbs/${FILE}/${SET}/..%2f..%2flibrary.sqlite`,
    `/thumbs/${FILE}/%2e%2e/1.jpg`,
    `/previews/${FILE}.mp4/../../../library.sqlite`,
    `/previews/${FILE}.sqlite`,
    `/films/parts/${FILE}.mp4`,
    "/films/..%2f..%2flibrary.sqlite",
  ])("does not open %s", (place) => {
    expect(mediaFile(`shotjay://library${place}`, LIBRARY)).toBeUndefined();
  });
});

describe("parseRange", () => {
  it.each([
    ["bytes=0-", { end: 99, start: 0 }],
    ["bytes=10-19", { end: 19, start: 10 }],
    ["bytes=90-500", { end: 99, start: 90 }],
    ["bytes=-10", { end: 99, start: 90 }],
    ["bytes=100-", undefined],
    ["bytes=-", undefined],
    ["items=1-2", undefined],
  ])("reads %s", (header, expected) => {
    expect(parseRange(header, 100)).toEqual(expected);
  });
});
