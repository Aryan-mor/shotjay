import { describe, expect, it } from "vitest";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { pickPictures } from "./pick-pictures";
import type { PictureContent } from "./picture-content";
import { splitIntoMoments, type KeyFrame } from "./split-into-moments";

const STEP = 500;

/** Two pictures with the same `look` are equal, and others have nothing in common. */
const picture = (look: number): PictureContent => ({
  colors: Float32Array.from({ length: 8 }, (_, index) => (index === look ? 1 : 0)),
  detail: 1,
  layout: Float32Array.from({ length: 8 }, (_, index) => (index === look ? 0.875 : -0.125)),
});

/** One look for each half second. */
const framesOf = (looks: readonly number[]): KeyFrame[] =>
  looks.map((look, index) => ({
    at: millisecondsSchema.parse(index * STEP),
    content: picture(look),
  }));

const split = (looks: readonly number[]): number[][] =>
  splitIntoMoments(framesOf(looks), millisecondsSchema.parse(looks.length * STEP)).map(
    ({ end, start }) => [start, end],
  );

const repeat = (look: number, times: number): number[] => Array.from({ length: times }, () => look);

describe("splitIntoMoments", () => {
  it("splits at a cut", () => {
    expect(split([...repeat(0, 6), ...repeat(1, 8)])).toEqual([
      [0, 3000],
      [3000, 7000],
    ]);
  });

  it("joins pieces that are too short", () => {
    expect(split([...repeat(0, 6), 1, ...repeat(0, 6)])).toEqual([
      [0, 3000],
      [3000, 6500],
    ]);
    expect(split([0, 1])).toEqual([[0, 1000]]);
  });

  it("does not take changing light for something new", () => {
    const party = Array.from({ length: 14 }, (_, index) => index % 5);
    expect(split(party)).toEqual([[0, 7000]]);
  });

  it("covers a long take without gaps, in pieces of 2 to 8 seconds", () => {
    for (const length of [17, 18, 20, 33, 100, 241]) {
      const pieces = split(repeat(0, length));
      expect(pieces[0]?.[0]).toBe(0);
      expect(pieces.at(-1)?.[1]).toBe(length * STEP);
      for (const [index, [start = 0, end = 0]] of pieces.entries()) {
        expect(end - start).toBeGreaterThanOrEqual(2000);
        expect(end - start).toBeLessThanOrEqual(8000);
        expect(pieces[index + 1]?.[0] ?? end).toBe(end);
      }
    }
  });

  it("splits a long take that has only one key frame", () => {
    const pieces = splitIntoMoments(framesOf([0]), millisecondsSchema.parse(20_000));
    expect(pieces.at(-1)?.end).toBe(20_000);
    expect(pieces.every(({ end, start }) => end - start <= 8000)).toBe(true);
  });
});

describe("pickPictures", () => {
  const moment = { end: millisecondsSchema.parse(3000), start: millisecondsSchema.parse(0) };

  it("spreads three pictures over the moment", () => {
    const times = framesOf(repeat(0, 12)).map(({ at }) => at);
    expect(pickPictures(moment, times)).toEqual([500, 1500, 2500]);
  });

  it("takes the nearest picture when the moment has none", () => {
    expect(pickPictures(moment, [millisecondsSchema.parse(4000)])).toEqual([4000]);
  });
});
