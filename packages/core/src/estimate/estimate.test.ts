import { describe, expect, it } from "vitest";
import { fileIdSchema, frameRateSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { JOB_STEPS } from "@packages/db/jobs/job-schema";
import type { WorkItem } from "@packages/db/jobs/work-list";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { estimateWork } from "./estimate";

const SOURCE = sourceIdSchema.parse("00000000-0000-4000-8000-000000000000");
const TO_DO = { steps: JOB_STEPS };
const DONE = { state: "done", took: null } as const;

const idOf = (index: number) =>
  fileIdSchema.parse(`00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);

const clip = (index: number, change: Partial<WorkItem> = {}): WorkItem => ({
  copyOf: null,
  duration: millisecondsSchema.parse(60_000),
  embed: null,
  faces: null,
  frameRate: frameRateSchema.parse("50/1"),
  hasSound: false,
  height: 2160,
  id: idOf(index),
  isHere: true,
  isStarted: true,
  kind: "video",
  measure: null,
  sourceId: SOURCE,
  speech: null,
  split: null,
  videoCodec: "h264",
  width: 3840,
  ...change,
});

describe("estimateWork", () => {
  it("reaches 100 % only when all later steps are done", () => {
    expect(estimateWork([clip(1)], TO_DO).percent).toBe(0);
    const half = estimateWork([clip(1, { split: DONE })], TO_DO);
    expect(half.percent).toBeGreaterThan(0);
    expect(half.percent).toBeLessThan(100);
    expect(
      estimateWork([clip(1, { embed: DONE, faces: DONE, measure: DONE, split: DONE })], TO_DO),
    ).toMatchObject({
      percent: 100,
      timeLeft: 0,
    });
  });

  it("does not wait for failed files or for folders that were not started", () => {
    const failed = clip(1, { split: { state: "failed", took: null } });
    const other = clip(2, { isStarted: false });
    const estimate = estimateWork([failed, other], TO_DO);
    expect(estimate.timeLeft).toBe(0);
    expect(estimate.forSource(SOURCE).time).toBeGreaterThan(0);
  });

  it("leaves out a step that cannot run now", () => {
    const file = clip(1, { faces: DONE, measure: DONE, split: DONE });
    const steps = JOB_STEPS.filter((step) => step !== "embed");
    expect(estimateWork([file], TO_DO).percent).toBeLessThan(100);
    expect(estimateWork([file], { steps })).toMatchObject({ percent: 100, timeLeft: 0 });
  });

  it("counts a copy once, and a small version as the quicker way", () => {
    const alone = estimateWork([clip(1)], TO_DO).timeLeft;
    const small = clip(2, { copyOf: idOf(1), height: 720, width: 1280 });
    expect(estimateWork([clip(1), small], TO_DO).timeLeft).toBeLessThan(alone);
    expect(estimateWork([clip(1), clip(3, { copyOf: idOf(1) })], TO_DO).timeLeft).toBe(alone);
  });

  it("follows the speed of this computer", () => {
    const slow = { state: "done", took: millisecondsSchema.parse(3_000_000) } as const;
    const expected = estimateWork([clip(1)], TO_DO).timeLeft;
    const files = [clip(1), clip(2, { embed: slow, measure: slow, split: slow })];
    expect(estimateWork(files, TO_DO).timeLeft).toBeGreaterThan(expected * 3);
  });
});
