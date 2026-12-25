import { z } from "zod";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { countJobs, listFailures, retryFailed } from "@packages/db/jobs/query";
import { listWork } from "@packages/db/jobs/work-list";
import { defineCommand } from "../define-command";
import { estimateWork } from "../estimate/estimate";
import { possibleSteps } from "./possible-steps";

/** More than this is not a list to read. All of them can still be tried again. */
const MAX_FAILURES_SHOWN = 100;

export const INDEXING_COMMANDS = {
  "indexing.continue": defineCommand({
    agents: false,
    description: "Continue indexing after a pause or after a problem.",
    effect: "write",
    input: z.object({}),
    run: ({ queue }) => {
      queue.continue();
    },
  }),
  "indexing.failures": defineCommand({
    agents: true,
    description: `List the files that could not be indexed, with the reason. At most ${MAX_FAILURES_SHOWN}.`,
    effect: "read",
    input: z.object({}),
    run: ({ db }) => listFailures(db, MAX_FAILURES_SHOWN),
  }),
  "indexing.pause": defineCommand({
    agents: false,
    description: "Pause indexing. Files that are being read are finished first.",
    effect: "write",
    input: z.object({}),
    run: ({ queue }) => {
      queue.pause();
    },
  }),
  "indexing.retry": defineCommand({
    agents: false,
    description: "Try a failed file again, or all of them when no file is given.",
    effect: "write",
    input: z.object({ fileId: fileIdSchema.optional() }),
    run: ({ db, queue }, { fileId }) => {
      retryFailed(db, fileId);
      queue.startMore();
    },
  }),
  "indexing.status": defineCommand({
    agents: true,
    description:
      "Say how much work is done, waiting or failed, also for each step, how long the rest takes in milliseconds, and whether indexing is paused.",
    effect: "read",
    input: z.object({}),
    run: ({ db, models, queue }) => {
      const steps = countJobs(db);
      const possible = possibleSteps(db, models);
      const total = (field: keyof typeof steps.identify): number =>
        possible.reduce((sum, step) => sum + steps[step][field], 0);
      const { percent, timeLeft } = estimateWork(listWork(db), {
        filesToIdentify: steps.identify.waiting,
        steps: possible,
      });
      return {
        ...queue.status(),
        done: total("done"),
        failed: total("failed"),
        percent,
        steps,
        timeLeft,
        unreachable: total("unreachable"),
        waiting: total("waiting"),
      };
    },
  }),
};
