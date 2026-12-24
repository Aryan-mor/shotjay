import { describe, expect, it } from "vitest";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { createNameMatch } from "./name-match";
import { wordsOf } from "./uniform-text";

const ID = "00000000-0000-4000-8000-000000000001";

const match = (typed: string) =>
  createNameMatch(wordsOf(typed))({
    camera: "Sony ILCE-7M4",
    fileId: fileIdSchema.parse(ID),
    folder: "video/ceremony",
    id: momentIdSchema.parse(ID),
    name: "DJI_0189.MP4",
    quality: null,
  });

describe("names", () => {
  it.each(["dji", "DJI_0189", "0189", "dji_01"])("is sure about %s", (typed) => {
    expect(match(typed)).toEqual({ isSure: true, part: "name" });
  });

  it("is not sure about a word that only begins like the name", () => {
    expect(match("dj")).toEqual({ isSure: false, part: "name" });
  });

  it("knows folders and cameras", () => {
    expect(match("ceremony")).toEqual({ isSure: true, part: "folder" });
    expect(match("sony")).toEqual({ isSure: true, part: "camera" });
  });

  it("wants every word, and more than one letter", () => {
    expect(match("dji flight")).toBeUndefined();
    expect(match("d")).toBeUndefined();
  });
});
