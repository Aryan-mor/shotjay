import { describe, expect, it } from "vitest";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { describeStatus, isWorking, shortProgress, type IndexingStatus } from "./progress";

const NOTHING = { done: 0, failed: 0, unreachable: 0, waiting: 0 };

const status = (change: Partial<IndexingStatus> = {}): IndexingStatus => ({
  done: 0,
  failed: 0,
  isPaused: false,
  percent: 0,
  problem: "",
  running: 0,
  scanning: [],
  steps: {
    embed: NOTHING,
    faces: NOTHING,
    identify: NOTHING,
    measure: NOTHING,
    speech: NOTHING,
    split: NOTHING,
  },
  timeLeft: 0,
  unreachable: 0,
  waiting: 0,
  ...change,
});

describe("indexing progress", () => {
  it("promises no number while the first folder is searched", () => {
    const scanning = [sourceIdSchema.parse("6d1b5c1e-6c1f-4b0e-9a4e-0f6f6f1f7a10")];
    expect(shortProgress(status({ scanning }))).toBe("…");
    expect(shortProgress(status({ percent: 50, waiting: 1 }))).toBe("50 %");
    expect(shortProgress(status({ done: 1 }))).toBe("");
  });

  it.each([
    [status(), "Up to date", false],
    [status({ waiting: 5 }), "Indexing", true],
    [status({ isPaused: true, waiting: 5 }), "Paused", false],
    [status({ isPaused: true }), "Up to date", false],
    [status({ problem: "ffmpeg is missing", waiting: 5 }), "Stopped", false],
  ])("describes %o as %s", (given, text, works) => {
    expect(describeStatus(given)).toBe(text);
    expect(isWorking(given)).toBe(works);
  });
});
