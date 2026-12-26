import type { ContentStep } from "@packages/db/jobs/job-schema";
import type { WorkItem } from "@packages/db/jobs/work-list";

const PIXELS_PER_MEGAPIXEL = 1e6;

/** How long one job of a step takes while others run next to it, in milliseconds. */
interface VideoCost {
  /** For opening the file. */
  base: number;
  /** For each second of the video. */
  second: number;
  /** For each megapixel in each second. */
  megapixel: number;
}

/**
 * Measured with 13 hours of footage from five cameras, on a laptop with 20 threads.
 * Speech was measured later, with 11 hours of sound and no other step running.
 */
const VIDEO_COSTS: Record<ContentStep, VideoCost> = {
  embed: { base: 250, megapixel: 0, second: 8 },
  faces: { base: 1000, megapixel: 0, second: 250 },
  measure: { base: 950, megapixel: 1.15, second: 72 },
  speech: { base: 2800, megapixel: 0, second: 63 },
  split: { base: 1000, megapixel: 1.1, second: 15 },
};
export const IDENTIFY_COST = 35;
const PHOTO_COSTS: Record<ContentStep, number> = {
  embed: 140,
  faces: 700,
  measure: 0,
  speech: 0,
  split: 575,
};

/** The mean size of the thumbnails. */
const VIDEO_BYTES_PER_SECOND = 9000;
const PHOTO_BYTES = 20_000;

export type Content = Pick<WorkItem, "duration" | "frameRate" | "height" | "kind" | "width">;

/** The library keeps a rate as a fraction, such as 30000/1001. */
export const framesPerSecond = (frameRate: null | string): number => {
  const [frames = 0, seconds = 1] = (frameRate ?? "25/1").split("/").map(Number);
  return frames / seconds;
};

export const costOf = (
  step: ContentStep,
  { duration, frameRate, height, kind, width }: Content,
): number => {
  if (kind === "photo") {
    return PHOTO_COSTS[step];
  }
  const { base, megapixel, second } = VIDEO_COSTS[step];
  const megapixels =
    ((width ?? 0) * (height ?? 0) * framesPerSecond(frameRate)) / PIXELS_PER_MEGAPIXEL;
  return base + ((duration ?? 0) / 1000) * (second + megapixel * megapixels);
};

export const bytesOf = ({ duration, kind }: Content): number =>
  kind === "photo" ? PHOTO_BYTES : ((duration ?? 0) / 1000) * VIDEO_BYTES_PER_SECOND;
