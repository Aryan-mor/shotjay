import { z } from "zod";
import type { MediaKind } from "../files/file-schema";

/** A job that is running is still waiting here, so nothing has to be repaired after a crash. */
export const jobStateSchema = z.enum(["done", "failed", "waiting"]);
export type JobState = z.infer<typeof jobStateSchema>;

/** Every step with its version. A higher version makes the step run again for every file. */
export const STEP_VERSIONS = {
  embed: 1,
  faces: 1,
  identify: 1,
  measure: 1,
  speech: 1,
  split: 1,
} as const;

export type JobStep = keyof typeof STEP_VERSIONS;

/** The order of the work. A step starts when the one before has nothing left to do. */
export const JOB_STEPS = [
  "identify",
  "split",
  "embed",
  "measure",
  "faces",
  "speech",
] as const satisfies readonly JobStep[];
export const jobStepSchema = z.enum(JOB_STEPS);

/** What follows from the content of a file. */
export const CONTENT_STEPS = JOB_STEPS.filter((step) => step !== "identify");
export type ContentStep = (typeof CONTENT_STEPS)[number];

interface Fits {
  hasSound: boolean | null;
  kind: MediaKind;
}

/** Photos have nothing to measure, and only a video with sound has something to hear. */
export const stepFits = (step: ContentStep, { hasSound, kind }: Fits): boolean => {
  if (step === "measure") {
    return kind === "video";
  }
  return step !== "speech" || (kind === "video" && hasSound === true);
};
