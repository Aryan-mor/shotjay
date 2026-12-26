import { describe, expect, it } from "vitest";
import { momentsOf } from "./fit-marks";

const FIRST = { end: 1000, start: 0 };
const SECOND = { end: 5000, start: 1000 };
const PHOTO = { end: 0, start: 0 };

describe("momentsOf", () => {
  it("takes every moment that is covered by more than half", () => {
    expect(momentsOf({ end: 5000, start: 0 }, [FIRST, SECOND])).toEqual([FIRST, SECOND]);
    expect(momentsOf({ end: 1100, start: 100 }, [FIRST, SECOND])).toEqual([FIRST]);
  });

  it("takes the one with the largest share when none is covered", () => {
    expect(momentsOf({ end: 2000, start: 800 }, [FIRST, SECOND])).toEqual([SECOND]);
  });

  it("always fits a photo, and nothing when that part is gone", () => {
    expect(momentsOf(PHOTO, [PHOTO])).toEqual([PHOTO]);
    expect(momentsOf({ end: 9000, start: 5000 }, [FIRST, SECOND])).toEqual([]);
  });
});
