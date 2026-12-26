import type { Connection } from "@packages/db/database";
import { JOB_STEPS, type JobStep } from "@packages/db/jobs/job-schema";
import { readAreFacesOff } from "@packages/db/library/query";
import { STEP_MODELS, type Models } from "../models/models";

/** A step without its model waits, and everything else goes on. */
export const possibleSteps = (db: Connection, models: Models): readonly JobStep[] => {
  const areFacesOff = readAreFacesOff(db);
  return JOB_STEPS.filter((step) => {
    if (step === "faces" && areFacesOff) {
      return false;
    }
    const id = STEP_MODELS[step];
    return id === undefined || models[id].state().status === "ready";
  });
};
