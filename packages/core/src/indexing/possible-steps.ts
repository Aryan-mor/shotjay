import { JOB_STEPS, type JobStep } from "@packages/db/jobs/job-schema";
import { STEP_MODELS, type Models } from "../models/models";

/** A step without its model waits, and everything else goes on. */
export const possibleSteps = (models: Models): readonly JobStep[] =>
  JOB_STEPS.filter((step) => {
    const id = STEP_MODELS[step];
    return id === undefined || models[id].state().status === "ready";
  });
