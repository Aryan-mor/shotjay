import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { makeClip } from "../test-media";
import { makeColorSamples } from "./color-samples";
import { CORRECTIONS } from "./correction";

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "shotjay-color-"));
});

afterEach(async () => {
  await rm(folder, { recursive: true });
});

describe("CORRECTIONS", () => {
  it("shows the middle gray of S-Log3 as a middle gray", () => {
    const middle = 420 / 1023;
    for (const value of CORRECTIONS["s-log3"]([middle, middle, middle])) {
      expect(value).toBeGreaterThan(0.45);
      expect(value).toBeLessThan(0.7);
    }
  });

  it.each(["dji-flat", "s-log3"] as const)("keeps %s between black and white", (profile) => {
    for (const color of [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
      [0, 0, 1],
    ] as const) {
      for (const value of CORRECTIONS[profile](color)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("makeColorSamples", () => {
  it("makes three different pictures of a clip", async () => {
    const file = path.join(folder, "clip.mp4");
    await makeClip(file);
    const samples = await makeColorSamples(
      { duration: millisecondsSchema.parse(1000), file },
      path.join(folder, "tables"),
    );
    const pictures = Object.values(samples);
    expect(pictures.every((picture) => picture.startsWith("data:image/jpeg;base64,/9j/"))).toBe(
      true,
    );
    expect(new Set(pictures).size).toBe(3);
  });
});
