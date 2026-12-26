import { describe, expect, it } from "vitest";
import {
  formatCount,
  formatDuration,
  formatFrameRate,
  formatLength,
  formatSize,
  formatTotalLength,
  toDateTimeInput,
} from "./format";

describe("format", () => {
  it.each([
    [formatLength(6_960), "0:07"],
    [formatLength(59_600), "1:00"],
    [formatLength(750_000), "12:30"],
    [formatLength(3_725_000), "1:02:05"],
    [formatTotalLength(37_440_000), "10.4 hours"],
    [formatTotalLength(60_000), "1 minute"],
    [formatDuration(20_000), "a minute"],
    [formatDuration(400_000), "7 minutes"],
    [formatDuration(1_270_000), "25 minutes"],
    [formatDuration(3_400_000), "1 hour"],
    [formatDuration(3_600_000), "1 hour"],
    [formatDuration(5_000_000), "1.5 hours"],
    [formatFrameRate("60000/1001"), "59.94"],
    [formatFrameRate("25/1"), "25"],
    [formatCount(1, "video"), "1 video"],
    [formatCount(1039, "video"), "1,039 videos"],
    [formatSize(268_581_746), "269 MB"],
    [formatSize(4_200_000_000), "4.2 GB"],
    [formatSize(900), "0.9 kB"],
  ])("writes %s as %s", (written, expected) => {
    expect(written).toBe(expected);
  });
});

describe("toDateTimeInput", () => {
  it("gives the time of this computer, without parts of a second", () => {
    const date = new Date(2024, 4, 1, 14, 5, 9, 480);
    expect(toDateTimeInput(date)).toBe("2024-05-01T14:05:09");
  });
});
